"use strict";
const express = require("express");
const { pool, SCHEMA } = require("./db");
const { hashPassword, verifyPassword, sessionCookie, clearCookie, requireUser, newApiKey, signSession } = require("./auth");
const { PLANS } = require("./plans");
const { effectivePlan } = require("./apikey");

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !EMAIL_RE.test(email || "") || !password || password.length < 6) {
    return res.status(400).json({ success: false, code: 400, message: "Name, a valid email and a password of 6+ characters are required." });
  }
  try {
    const u = await pool.query(
      `INSERT INTO ${SCHEMA}.users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email`,
      [name.trim(), email.toLowerCase().trim(), hashPassword(password)]);
    const user = u.rows[0];
    const k = await pool.query(
      `INSERT INTO ${SCHEMA}.api_keys (user_id, api_key, plan) VALUES ($1, $2, 'demo') RETURNING api_key`,
      [user.id, newApiKey()]);
    res.setHeader("Set-Cookie", sessionCookie(user.id));
    return res.json({ success: true, code: 200, data: { user, apiKey: k.rows[0].api_key, plan: "demo", token: signSession(user.id) } });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ success: false, code: 409, message: "An account with this email already exists." });
    return res.status(500).json({ success: false, code: 500, message: "Registration failed." });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  const r = await pool.query(`SELECT * FROM ${SCHEMA}.users WHERE email = $1`, [String(email || "").toLowerCase().trim()]);
  const user = r.rows[0];
  if (!user || !verifyPassword(password || "", user.password_hash)) {
    return res.status(401).json({ success: false, code: 401, message: "Wrong email or password." });
  }
  res.setHeader("Set-Cookie", sessionCookie(user.id));
  return res.json({ success: true, code: 200, data: { user: { id: user.id, name: user.name, email: user.email, is_admin: user.is_admin }, token: signSession(user.id) } });
});

router.post("/logout", (req, res) => {
  res.setHeader("Set-Cookie", clearCookie);
  return res.json({ success: true, code: 200, data: {} });
});

// Account + key + today's usage — powers the member dashboard.
router.get("/me", requireUser, async (req, res) => {
  const k = await pool.query(`SELECT * FROM ${SCHEMA}.api_keys WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [req.user.id]);
  const key = k.rows[0] || null;
  let usedToday = 0;
  if (key) {
    const u = await pool.query(`SELECT count FROM ${SCHEMA}.usage_daily WHERE user_id = $1 AND day = CURRENT_DATE`, [req.user.id]);
    usedToday = u.rows[0] ? u.rows[0].count : 0;
  }
  const isOwner = !!req.user.is_admin;
  const planId = isOwner ? "owner" : (key ? effectivePlan(key) : "demo");
  return res.json({
    success: true, code: 200,
    data: {
      user: req.user,
      apiKey: key ? key.api_key : null,
      keyStatus: key ? key.status : null,
      plan: planId,
      planName: isOwner ? "Owner" : PLANS[planId].name,
      dailyLimit: isOwner ? null : PLANS[planId].dailyLimit,
      usedToday,
      expiresAt: isOwner ? null : (key ? key.expires_at : null),
      plans: PLANS,
    },
  });
});

router.post("/regenerate-key", requireUser, async (req, res) => {
  const fresh = newApiKey();
  await pool.query(`UPDATE ${SCHEMA}.api_keys SET api_key = $1 WHERE user_id = $2`, [fresh, req.user.id]);
  return res.json({ success: true, code: 200, data: { apiKey: fresh } });
});

module.exports = router;
