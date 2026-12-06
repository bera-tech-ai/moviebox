"use strict";
const express = require("express");
const { pool, SCHEMA } = require("./db");
const { requireAdmin } = require("./auth");
const { PLANS, PLAN_DAYS } = require("./plans");
const { effectivePlan } = require("./apikey");

const router = express.Router();
router.use(requireAdmin);

router.get("/overview", async (req, res) => {
  const users = await pool.query(`SELECT COUNT(*)::int AS n FROM ${SCHEMA}.users`);
  const revenue = await pool.query(`SELECT COALESCE(SUM(amount),0)::int AS total FROM ${SCHEMA}.payments WHERE status='success'`);
  const today = await pool.query(`SELECT COALESCE(SUM(count),0)::int AS n FROM ${SCHEMA}.usage_daily WHERE day = CURRENT_DATE`);
  const total = await pool.query(`SELECT value FROM ${SCHEMA}.stats WHERE key='total_requests'`);
  const plans = await pool.query(`SELECT plan, COUNT(*)::int AS n FROM ${SCHEMA}.api_keys GROUP BY plan`);
  const recentPayments = await pool.query(
    `SELECT p.id, p.plan, p.amount, p.phone, p.status, p.created_at, u.email
     FROM ${SCHEMA}.payments p JOIN ${SCHEMA}.users u ON u.id = p.user_id
     ORDER BY p.created_at DESC LIMIT 15`);
  const expiring = await pool.query(
    `SELECT u.email, k.plan, k.expires_at FROM ${SCHEMA}.api_keys k JOIN ${SCHEMA}.users u ON u.id = k.user_id
     WHERE k.expires_at IS NOT NULL AND k.expires_at > now() AND k.expires_at < now() + interval '5 days'
     ORDER BY k.expires_at`);
  return res.json({ success: true, code: 200, data: {
    members: users.rows[0].n,
    revenueKes: revenue.rows[0].total,
    requestsToday: today.rows[0].n,
    requestsTotal: Number(total.rows[0] ? total.rows[0].value : 0),
    plans: Object.fromEntries(plans.rows.map(r => [r.plan, r.n])),
    recentPayments: recentPayments.rows,
    expiringSoon: expiring.rows,
  }});
});

router.get("/users", async (req, res) => {
  const r = await pool.query(
    `SELECT u.id, u.name, u.email, u.is_admin, u.created_at,
            k.api_key, k.plan, k.status, k.expires_at,
            COALESCE(ud.count, 0) AS used_today
     FROM ${SCHEMA}.users u
     LEFT JOIN ${SCHEMA}.api_keys k ON k.user_id = u.id
     LEFT JOIN ${SCHEMA}.usage_daily ud ON ud.user_id = u.id AND ud.day = CURRENT_DATE
     ORDER BY u.created_at DESC LIMIT 200`);
  const users = r.rows.map(row => ({ ...row, effective_plan: row.api_key ? effectivePlan(row) : null, daily_limit: row.api_key ? PLANS[effectivePlan(row)].dailyLimit : null }));
  return res.json({ success: true, code: 200, data: users });
});

router.post("/users/:id/key-status", async (req, res) => {
  const { status } = req.body || {};
  if (!["active", "suspended"].includes(status)) return res.status(400).json({ success: false, code: 400, message: "status must be active or suspended" });
  await pool.query(`UPDATE ${SCHEMA}.api_keys SET status = $1 WHERE user_id = $2`, [status, req.params.id]);
  return res.json({ success: true, code: 200, data: { status } });
});

// Comp or extend a member: set plan + expiry (days from now, default plan length).
router.post("/users/:id/plan", async (req, res) => {
  const { plan, days } = req.body || {};
  if (!PLANS[plan]) return res.status(400).json({ success: false, code: 400, message: "Unknown plan." });
  const n = Number.isFinite(days) && days > 0 ? Math.floor(days) : PLAN_DAYS;
  if (plan === "demo") {
    await pool.query(`UPDATE ${SCHEMA}.api_keys SET plan='demo', expires_at=NULL WHERE user_id=$1`, [req.params.id]);
  } else {
    await pool.query(
      `UPDATE ${SCHEMA}.api_keys SET plan=$1, expires_at = now() + ($2 || ' days')::interval WHERE user_id=$3`,
      [plan, String(n), req.params.id]);
  }
  return res.json({ success: true, code: 200, data: { plan } });
});

module.exports = router;
