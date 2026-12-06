# Cinemax API — by Bera Tech

Production-ready REST APIs for movies, series, live sports, live TV, music,
novels and news, powered by the Cinemax provider layer. Casper-style JSON
envelope on every response:

```json
{ "developer": "BERA TECH", "owner": "BRUCE BERA", "success": true, "code": 200, "data": { } }
```

## Features

- **31 endpoints** across 7 categories (Movies, Sports, Live TV, Music, Novels, News, Shorts)
- Self-service accounts: register → Demo API key instantly (100 requests/day)
- Paid plans via **PayHero M-Pesa STK push** — the plan activates automatically on payment
- Member dashboard (key, usage, expiry, upgrades) and an admin console
- Public docs site with live endpoint testers

## Run it

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL at minimum
npm start
```

Environment:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon/Postgres connection string (schema `cinemax_api` is auto-created) |
| `PORT` | Listen port (default 3000) |
| `PUBLIC_URL` | Public base URL, used for the PayHero callback |
| `SESSION_SECRET` | Session + callback signing secret (derived from DATABASE_URL if unset) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seeds the admin account on first boot |
| `PAYHERO_AUTH_TOKEN` / `PAYHERO_CHANNEL_ID` | PayHero credentials for M-Pesa purchases |

## Auth

Send your key as an `x-api-key` header or `?apikey=` query parameter.
Plans: Demo (free, 100/day) · Personal KES 300/mo (3,000/day) ·
Pro KES 800/mo (15,000/day) · Reseller KES 2,000/mo (60,000/day).
Expired paid plans fall back to Demo — keys never die.

© 2026 Bera Tech · Developer: BRUCE BERA
