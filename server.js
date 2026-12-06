"use strict";
const path = require("node:path");
const express = require("express");
const { initDb, pool, SCHEMA } = require("./src/db");
const { ok } = require("./src/envelope");
const { CATEGORIES, ENDPOINTS } = require("./src/catalogue");

const app = express();
app.use(express.json({ limit: "1mb" }));
// CORS: the API is key-authenticated (header/query, no cookies), so any
// origin may call it from a browser — customers build web apps on it.
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-api-key");
  res.setHeader("Access-Control-Max-Age", "86400");
  if (req.method === "OPTIONS") return res.status(204).end();
  next();
});
app.use(express.urlencoded({ extended: false }));

// Start listening immediately; the database initialises in the background so
// slow DB connections can never fail a host's port check. API routes wait
// for readiness (bounded), static pages and health answer at once.
let dbReadyResolve;
const dbReady = new Promise((resolve) => { dbReadyResolve = resolve; });
(async () => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await initDb();
      console.log("database ready");
      dbReadyResolve(true);
      return;
    } catch (e) {
      console.error(`DB init attempt ${attempt} failed:`, e.message);
      if (attempt >= 5) { dbReadyResolve(false); return; }
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
})();

app.get("/api/health", (req, res) => res.json({ ok: true, service: "cinemax-api" }));
app.use("/api", async (req, res, next) => {
  const ready = await Promise.race([dbReady, new Promise((r) => setTimeout(() => r("timeout"), 20000))]);
  if (ready !== true) return res.status(503).json({ success: false, code: 503, message: "Service is starting up. Try again in a moment." });
  return next();
});

app.get("/api/stats", async (req, res) => {
  const r = await pool.query(`SELECT value FROM ${SCHEMA}.stats WHERE key='total_requests'`);
  return ok(res, {
    totalRequests: Number(r.rows[0] ? r.rows[0].value : 0),
    endpoints: ENDPOINTS.length,
    categories: CATEGORIES.length,
  });
});
app.get("/api/catalogue", (req, res) => ok(res, { categories: CATEGORIES, endpoints: ENDPOINTS }));

app.use("/api/auth", require("./src/routes-account"));
const { apiRouter, publicRouter } = require("./src/routes-api");
app.use("/api/v1", apiRouter);
app.use("/api", publicRouter);
app.use("/api/payments", require("./src/routes-payments"));
app.use("/api/admin", require("./src/routes-admin"));

// Pages
const pub = path.join(__dirname, "webroot");
app.use(express.static(pub, { extensions: ["html"] }));
app.get("/", (req, res) => res.sendFile(path.join(pub, "index.html")));

// On a classic host (BeraHost/local) this file is run directly and listens.
// On Vercel it is imported by api/index.js as a serverless handler instead.
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, "0.0.0.0", () => console.log(`cinemax-api listening on :${PORT}`));
}
module.exports = app;
