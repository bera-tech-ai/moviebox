"use strict";
const { readFileSync, existsSync } = require("node:fs");
const { Pool } = require("pg");

// Minimal .env loader (no dependency): only fills vars that are not set.
(function loadEnv() {
  const path = require("node:path").join(__dirname, "..", ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
})();

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
});

const SCHEMA = "cinemax_api";

async function initDb() {
  await pool.query(`CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_admin BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.api_keys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
      api_key TEXT NOT NULL UNIQUE,
      plan TEXT NOT NULL DEFAULT 'demo',
      status TEXT NOT NULL DEFAULT 'active',
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS api_keys_user_idx ON ${SCHEMA}.api_keys(user_id);
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.usage_daily (
      user_id UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
      day DATE NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, day)
    );
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.usage_endpoints (
      user_id UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL,
      count BIGINT NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, endpoint)
    );
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL,
      amount INTEGER NOT NULL,
      phone TEXT NOT NULL,
      reference TEXT,
      checkout_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.stats (
      key TEXT PRIMARY KEY,
      value BIGINT NOT NULL DEFAULT 0
    );
    INSERT INTO ${SCHEMA}.stats (key, value) VALUES ('total_requests', 0)
    ON CONFLICT (key) DO NOTHING;
  `);
  // Seed the admin account when credentials are provided via env.
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const { hashPassword } = require("./auth");
    await pool.query(
      `INSERT INTO ${SCHEMA}.users (name, email, password_hash, is_admin)
       VALUES ('Bruce Bera', $1, $2, true)
       ON CONFLICT (email) DO UPDATE SET is_admin = true, password_hash = EXCLUDED.password_hash`,
      [process.env.ADMIN_EMAIL.trim().toLowerCase(), hashPassword(process.env.ADMIN_PASSWORD.trim())]);
    const admin = await pool.query(`SELECT id FROM ${SCHEMA}.users WHERE email = $1`, [process.env.ADMIN_EMAIL.trim().toLowerCase()]);
    const { newApiKey } = require("./auth");
    await pool.query(
      `INSERT INTO ${SCHEMA}.api_keys (user_id, api_key, plan)
       SELECT $1, $2, 'reseller' WHERE NOT EXISTS (SELECT 1 FROM ${SCHEMA}.api_keys WHERE user_id = $1)`,
      [admin.rows[0].id, newApiKey()]);
  }
}

module.exports = { pool, initDb, SCHEMA };
