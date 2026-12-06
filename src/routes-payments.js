"use strict";
const crypto = require("node:crypto");
const express = require("express");
const { pool, SCHEMA } = require("./db");
const { requireUser } = require("./auth");
const { PLANS, PLAN_DAYS } = require("./plans");

// PayHero integration — same proven pattern as BeraHost:
// STK push via backend.payhero.co.ke, signed callback URL, amount re-checked
// on the callback, payment claimed atomically from 'pending'.
const SECRET = process.env.SESSION_SECRET ||
  crypto.createHash("sha256").update("cinemax-api:" + (process.env.DATABASE_URL || "")).digest("hex");

function callbackSig(reference) {
  return crypto.createHmac("sha256", SECRET).update(`CXAPI-PAYMENT-${reference}`).digest("hex").slice(0, 40);
}
function callbackBase() {
  return (process.env.PUBLIC_URL || "").replace(/\/$/, "");
}
function normalizePhone(raw) {
  const p = String(raw || "").replace(/[\s\-\(\)\+]/g, "");
  if (/^07\d{8}$/.test(p) || /^01\d{8}$/.test(p)) return `254${p.slice(1)}`;
  if (/^254[71]\d{8}$/.test(p)) return p;
  return null;
}
function payheroCreds() {
  const authToken = process.env.PAYHERO_AUTH_TOKEN;
  const channelId = process.env.PAYHERO_CHANNEL_ID;
  return authToken && channelId ? { authToken, channelId } : null;
}

const router = express.Router();

// Start a purchase: creates the payment row, fires the STK push.
router.post("/buy", requireUser, async (req, res) => {
  const { plan, phone } = req.body || {};
  if (!PLANS[plan] || plan === "demo") {
    return res.status(400).json({ success: false, code: 400, message: "Choose a valid paid plan." });
  }
  const normalized = normalizePhone(phone);
  if (!normalized) return res.status(400).json({ success: false, code: 400, message: "Enter a valid M-Pesa number (07…, 01… or 254…)." });
  const creds = payheroCreds();
  if (!creds) return res.status(503).json({ success: false, code: 503, message: "Payments are not configured yet. Please check back soon." });

  const amount = PLANS[plan].price;
  const ins = await pool.query(
    `INSERT INTO ${SCHEMA}.payments (user_id, plan, amount, phone, status) VALUES ($1, $2, $3, $4, 'pending') RETURNING id`,
    [req.user.id, plan, amount, normalized]);
  const payment = ins.rows[0];
  const reference = `CXAPI-${payment.id}`;
  await pool.query(`UPDATE ${SCHEMA}.payments SET reference = $1 WHERE id = $2`, [reference, payment.id]);

  try {
    const response = await fetch("https://backend.payhero.co.ke/api/v2/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${creds.authToken.replace(/^Basic\s+/i, "")}` },
      body: JSON.stringify({
        amount, phone_number: normalized, channel_id: parseInt(creds.channelId, 10),
        provider: "m-pesa", external_reference: reference,
        callback_url: `${callbackBase()}/api/payments/callback?sig=${callbackSig(reference)}`,
      }),
    });
    const data = await response.json().catch(() => ({}));
    await pool.query(
      `UPDATE ${SCHEMA}.payments SET checkout_id = $1, status = $2, updated_at = now() WHERE id = $3`,
      [String(data.reference || data.id || ""), response.ok ? "pending" : "failed", payment.id]);
    if (!response.ok) throw new Error("PayHero rejected the payment request");
  } catch (e) {
    await pool.query(`UPDATE ${SCHEMA}.payments SET status = 'failed', updated_at = now() WHERE id = $1`, [payment.id]);
    return res.status(502).json({ success: false, code: 502, message: "The payment request failed. Please try again." });
  }
  return res.json({ success: true, code: 200, data: { paymentId: payment.id, plan, amount, status: "pending", message: "Check your phone and enter your M-Pesa PIN to complete the payment." } });
});

// PayHero callback: verifies the signature, re-checks the amount, claims the
// payment once, then activates the plan on the member's key.
router.post("/callback", async (req, res) => {
  const body = req.body || {};
  const reference = String(body.external_reference || body.ExternalReference || "");
  if (!reference.startsWith("CXAPI-")) return res.json({ message: "OK" });
  if (req.query.sig !== callbackSig(reference)) return res.json({ message: "OK" });
  const isSuccess = body.status === "SUCCESS" || body.ResultCode === "0" || body.Status === "Success" || body.response?.ResultCode === "0";
  const reportedAmount = body.amount ?? body.Amount ?? body.TransAmount ?? body.response?.TransAmount;
  try {
    const found = await pool.query(`SELECT * FROM ${SCHEMA}.payments WHERE reference = $1`, [reference]);
    const txn = found.rows[0];
    if (!txn || txn.status !== "pending") return res.json({ message: "OK" });
    if (isSuccess && reportedAmount !== undefined && Math.round(Number(reportedAmount)) !== txn.amount) {
      await pool.query(`UPDATE ${SCHEMA}.payments SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'pending'`, [txn.id]);
      return res.json({ message: "OK" });
    }
    const claimed = await pool.query(
      `UPDATE ${SCHEMA}.payments SET status = $1, updated_at = now() WHERE id = $2 AND status = 'pending' RETURNING *`,
      [isSuccess ? "success" : "failed", txn.id]);
    if (!claimed.rows[0] || !isSuccess) return res.json({ message: "OK" });
    // Activate: extend from the current expiry if the paid plan is still live.
    await pool.query(
      `UPDATE ${SCHEMA}.api_keys
       SET plan = $1,
           expires_at = (CASE WHEN plan = $1 AND expires_at > now() THEN expires_at ELSE now() END) + ($2 || ' days')::interval
       WHERE user_id = $3`,
      [txn.plan, String(PLAN_DAYS), txn.user_id]);
  } catch (e) {
    console.error("PayHero callback error:", e.message);
  }
  return res.json({ message: "OK" });
});

// The dashboard polls this while the member completes the STK prompt.
router.get("/status/:id", requireUser, async (req, res) => {
  const r = await pool.query(`SELECT id, plan, amount, status, created_at FROM ${SCHEMA}.payments WHERE id = $1 AND user_id = $2`, [req.params.id, req.user.id]);
  if (!r.rows[0]) return res.status(404).json({ success: false, code: 404, message: "Payment not found." });
  return res.json({ success: true, code: 200, data: r.rows[0] });
});

module.exports = router;
