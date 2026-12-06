"use strict";
const { pool, SCHEMA } = require("./db");
const { PLANS } = require("./plans");
const { fail } = require("./envelope");

// Effective plan: a paid plan counts only until expires_at; after that the
// key falls back to Demo (never fully dead).
function effectivePlan(keyRow) {
  const plan = PLANS[keyRow.plan] ? keyRow.plan : "demo";
  if (plan !== "demo" && keyRow.expires_at && new Date(keyRow.expires_at) < new Date()) return "demo";
  return plan;
}

async function findKey(apiKey) {
  if (!apiKey || typeof apiKey !== "string") return null;
  const r = await pool.query(
    `SELECT k.*, u.email, u.name, u.is_admin FROM ${SCHEMA}.api_keys k
     JOIN ${SCHEMA}.users u ON u.id = k.user_id WHERE k.api_key = $1`, [apiKey]);
  return r.rows[0] || null;
}

// Atomically claim one request against today's quota. Returns the new count,
// or null when the daily limit is already reached.
async function claimQuota(userId, limit) {
  await pool.query(
    `INSERT INTO ${SCHEMA}.usage_daily (user_id, day, count) VALUES ($1, CURRENT_DATE, 0)
     ON CONFLICT (user_id, day) DO NOTHING`, [userId]);
  const r = await pool.query(
    `UPDATE ${SCHEMA}.usage_daily SET count = count + 1
     WHERE user_id = $1 AND day = CURRENT_DATE AND count < $2 RETURNING count`,
    [userId, limit]);
  return r.rows[0] ? r.rows[0].count : null;
}

async function recordUse(userId, endpoint) {
  await pool.query(
    `INSERT INTO ${SCHEMA}.usage_endpoints (user_id, endpoint, count) VALUES ($1, $2, 1)
     ON CONFLICT (user_id, endpoint) DO UPDATE SET count = ${SCHEMA}.usage_endpoints.count + 1`,
    [userId, endpoint]);
  await pool.query(
    `UPDATE ${SCHEMA}.stats SET value = value + 1 WHERE key = 'total_requests'`);
}

// Express middleware for all /api/v1/* content routes.
async function apiKeyAuth(req, res, next) {
  try {
    const apiKey = req.headers["x-api-key"] || req.query.apikey;
    const keyRow = await findKey(apiKey);
    if (!keyRow) return fail(res, 401, "Invalid or missing API key. Get yours at /register.");
    if (keyRow.status !== "active") return fail(res, 403, "This API key is suspended. Contact Bera Tech.");
    // The owner/admin is not a customer: no plan, no quota.
    if (keyRow.is_admin) {
      req.apiUser = { userId: keyRow.user_id, plan: "owner", usedToday: 0, dailyLimit: null };
      recordUse(keyRow.user_id, req.baseUrl + req.path).catch(() => {});
      return next();
    }
    const planId = effectivePlan(keyRow);
    const plan = PLANS[planId];
    const used = await claimQuota(keyRow.user_id, plan.dailyLimit);
    if (used === null) {
      return fail(res, 429, `Daily limit reached for the ${plan.name} plan (${plan.dailyLimit}/day). Upgrade at /dashboard.`);
    }
    req.apiUser = { userId: keyRow.user_id, plan: planId, usedToday: used, dailyLimit: plan.dailyLimit };
    recordUse(keyRow.user_id, req.baseUrl + req.path).catch(() => {});
    next();
  } catch (e) {
    return fail(res, 500, "Internal error while checking the API key.");
  }
}

module.exports = { apiKeyAuth, effectivePlan, findKey };
