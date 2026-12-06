"use strict";
const path = require("node:path");
const express = require("express");
const { initDb, pool, SCHEMA } = require("./src/db");
const { ok } = require("./src/envelope");
const { CATEGORIES, ENDPOINTS } = require("./src/catalogue");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));

app.get("/api/health", (req, res) => res.json({ ok: true, service: "cinemax-api" }));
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

const PORT = process.env.PORT || 3000;
initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`cinemax-api listening on :${PORT}`));
  })
  .catch((e) => { console.error("DB init failed:", e.message); process.exit(1); });
