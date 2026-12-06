"use strict";
const crypto = require("node:crypto");
const { pool, SCHEMA } = require("./db");

// Session secret: env override, else derived from the DB URL (stable across
// restarts, never leaves the server).
const SECRET = process.env.SESSION_SECRET ||
  crypto.createHash("sha256").update("cinemax-api:" + (process.env.DATABASE_URL || "")).digest("hex");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, "hex"));
}

function signSession(userId) {
  const payload = Buffer.from(JSON.stringify({ u: userId, exp: Date.now() + 30 * 864e5 })).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function readSession(req) {
  // Bearer token first: the site is served under a path prefix on shared
  // hosting, where cookie paths cannot be scoped reliably. Login/register
  // responses return the token; the pages store it and send it as a header.
  let token = null;
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) token = auth.slice(7);
  if (!token) {
    const raw = (req.headers.cookie || "").split(";").map(s => s.trim()).find(s => s.startsWith("cx_session="));
    if (raw) token = raw.slice("cx_session=".length);
  }
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expect = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!data.u || data.exp < Date.now()) return null;
    return data.u;
  } catch { return null; }
}
function sessionCookie(userId) {
  return `cx_session=${signSession(userId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}`;
}
const clearCookie = "cx_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";

async function currentUser(req) {
  const userId = readSession(req);
  if (!userId) return null;
  const r = await pool.query(
    `SELECT id, name, email, is_admin, created_at FROM ${SCHEMA}.users WHERE id = $1`, [userId]);
  return r.rows[0] || null;
}
async function requireUser(req, res, next) {
  const user = await currentUser(req);
  if (!user) return res.status(401).json({ success: false, code: 401, message: "Login required." });
  req.user = user;
  next();
}
async function requireAdmin(req, res, next) {
  const user = await currentUser(req);
  if (!user || !user.is_admin) return res.status(403).json({ success: false, code: 403, message: "Admin only." });
  req.user = user;
  next();
}

function newApiKey() {
  return "cx_" + crypto.randomBytes(24).toString("hex");
}

module.exports = {
  hashPassword, verifyPassword, sessionCookie, clearCookie, signSession,
  currentUser, requireUser, requireAdmin, newApiKey,
};
