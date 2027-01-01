# StockIntel: Free-Tier Cloud Deployment Guide

Deploy the full StockIntel stack for $0/month using Vercel + Render + Neon + Upstash + Groq.

## Architecture

```
Browser → Vercel (Next.js frontend)
              ↓ /api/* rewrite
         Render (FastAPI only, one uvicorn process)
              ↓                    ↓
     Neon (Postgres)        Upstash (Redis)
              ↓
         Groq (LLM)
```

> **One process, no worker.** Render's free tier gives one web service (750 instance-hours/month, and a 24/7 pinger already uses ~744 of them), so the API process does the periodic work itself: an in-process loop refreshes quotes, publishes LiveFeed events and checks price alerts every `REFRESH_MARKET` seconds, and the `/health/warm` pinger refreshes the dashboard snapshots. (The old Celery worker/beat code has been removed.)

## Prerequisites

- GitHub account (repo must be pushed to GitHub for Vercel and Render to deploy from)
- Free accounts on: [Groq](https://console.groq.com), [Neon](https://neon.tech), [Upstash](https://upstash.com), [Render](https://render.com), [Vercel](https://vercel.com)

---

## Step 1: Groq API key

1. Go to https://console.groq.com/keys
2. Click **Create API Key**, name it `stockintel`
3. Copy the key (`gsk_...`). You'll need it in Step 5.

**Free tier limits:** 30 RPM, 6,000 TPM, 1,000 RPD. More than enough for a portfolio project.

**Model:** `openai/gpt-oss-120b` (default in config). If Groq retires a model, the app switches to the next available one in `GROQ_PREFERRED_MODELS` (`backend/app/adapters/ai.py`) and logs `groq.model_retired`.

---

## Step 2: Neon Postgres

1. Go to https://console.neon.tech → **New Project**
2. Name: `stockintel`, Region: pick closest to your Render region (US East recommended)
3. After creation, copy the **Connection string** from the dashboard. It looks like:
   ```
   postgresql://neondb_owner:xxxx@ep-xxx-xxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
4. **Change two things** in the connection string for SQLAlchemy async:
   - Add `+asyncpg` after `postgresql`
   - Change `?sslmode=require` to `?ssl=require` (asyncpg uses `ssl`, not `sslmode`)
   ```
   postgresql+asyncpg://neondb_owner:xxxx@ep-xxx-xxx-pooler.us-east-2.aws.neon.tech/neondb?ssl=require
   ```
5. Run the schema against Neon. In the Neon console's **SQL Editor**, paste the contents of `db/schema.sql`, then `db/seed.sql`, and run them.

**Free tier:** 0.5 GB storage, 100 compute-hours/month, scale-to-zero. No expiry.

---

## Step 3: Upstash Redis

1. Go to https://console.upstash.com → **Create Database**
2. Name: `stockintel`, Region: `us-east-1` (match Render/Neon)
3. After creation, go to the database details page
4. Click the **TCP** tab (not REST), then click the eye icon to reveal the password. Copy the **Redis connection string**:
   ```
   rediss://default:xxxx@us1-xxx-xxx.upstash.io:6379
   ```
   The `rediss://` (double s) means TLS, this is required.
5. Append `/0` to pick the logical database:
   ```
   REDIS_URL=rediss://default:xxxx@us1-xxx.upstash.io:6379/0
   ```

**Free tier:** 256 MB, 500K commands/month. With the reduced refresh intervals (already committed), expect ~90K–120K commands/month during active use.

**Important:** Upstash requires TLS. The `rediss://` scheme handles this automatically with the `redis` Python library.

---

## Step 4: Render (Backend)

### 4a. Create Web Service

1. Go to https://dashboard.render.com → **New** → **Web Service**
2. Connect your GitHub repo
3. Configure:
   - **Name:** `stockintel-api`
   - **Region:** US East (Ohio), matches Neon/Upstash
   - **Root Directory:** `backend`
   - **Runtime:** Docker (it will use your existing `backend/Dockerfile`)
   - **Instance Type:** Free
   - **Start Command override (IMPORTANT):** Leave blank, uses Dockerfile CMD (`uvicorn`)

### 4b. Set Environment Variables

In the Render dashboard under **Environment**, add these:

| Variable | Value |
|----------|-------|
| `ENV` | `prod` |
| `DATA_MODE` | `live` |
| `AI_PROVIDER` | `groq` |
| `GROQ_API_KEY` | `gsk_...` (from Step 1) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` (optional; the app auto-switches if Groq retires a model) |
| `DATABASE_URL` | `postgresql+asyncpg://...` (from Step 2) |
| `REDIS_URL` | `rediss://...@.../0` (from Step 3) |
| `CORS_ORIGINS` | `https://your-app.vercel.app` (plain string, update after Vercel deploy) |
| `AUTH_SECRET` | Generate one: `python -c "import secrets; print(secrets.token_urlsafe(32))"` |
| `AUTO_CREATE_TABLES` | `true` |
| `FINNHUB_API_KEY` | Your Finnhub key (optional) |
| `ALPHAVANTAGE_API_KEY` | Your Alpha Vantage key (optional) |
| `TWELVEDATA_API_KEY` | Free key from https://twelvedata.com (US price history backup; 800 credits/day) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Optional: turns on phone/desktop notifications for price alerts. Generate once with `cd backend && python -m scripts.gen_vapid` (keep the private key secret). |
| `FRED_API_KEY` | Optional: official US release dates (CPI, jobs, GDP...) for the Economic Calendar. Free key from https://fred.stlouisfed.org/docs/api/api_key.html. Without it the card shows Fed meetings only. |
| `SENTRY_DSN` | Optional: backend error tracking on Sentry's free tier (5K errors/month). Errors only, no tracing. |

### 4c. Prevent Sleep + Keep Data Warm (Critical)

Render free services sleep after 15 minutes of inactivity. To keep the in-process refresh loop running **and** keep every dashboard card pre-computed:

1. Go to https://cron-job.org (free, no credit card)
2. Create a cron job:
   - **URL:** `https://stockintel-api.onrender.com/health/warm`  ← note `/warm`
   - **Schedule:** Every 10 minutes
   - **Method:** GET
3. This keeps the service awake (so the refresh loop and alert checks keep running and WebSockets stay alive) **and** touches every dashboard snapshot. `/health/warm` serves each snapshot instantly and only kicks a background recompute when it is stale, so your data stays fresh without ever blocking a request or hammering provider rate limits.

> **Why `/health/warm` and not `/health`?** `/health` only prevents sleep. `/health/warm` also refreshes the durable snapshots that back Discovery / Top Analyst Picks / Retail Sentiment / Sector Rotation / Heatmap, so the first real visitor after an idle stretch gets warm data instead of empty cards. If you already have a cron pointed at `/health`, just change the path to `/health/warm`.

> **Why 10 minutes, not 5?** Render sleeps after 15 min idle, so 10-min pings still comfortably prevent that. Every ping is a handful of Redis commands per snapshot; halving the frequency roughly halves that load. Upstash's free tier caps at 500K commands/month -- combined with the frontend's own polling (each open dashboard tab re-queries independently), 5-min pings leave much less headroom. If you already have a 5-min job configured, just widen the interval.

**Backup pinger:** `.github/workflows/keep-warm.yml` also pings `/health` every 4 minutes. If it fails five times in a row, it opens a GitHub issue, which GitHub emails to the owner, and closes it on recovery. cron-job.org can stop a job that keeps failing, so turn on its failure and disabled-job notifications too.

**Alternative pingers:** UptimeRobot (free, 5-min intervals, 10 if supported), Kuma (self-hosted).

### 4e. Get told when live data breaks (optional)

The API reports `"mock_recent": true` on `/health` while it is serving sample data (every live source failed). A free [UptimeRobot](https://uptimerobot.com) keyword monitor turns that into an email:

1. **Add New Monitor → Keyword**
2. **URL:** `https://your-app.vercel.app/backend-health`
3. **Keyword:** `"mock_recent":false`, alert when the keyword **does not exist**
4. **Interval:** 15 minutes (the free plan allows 5; 15 keeps it light). It reads in-process counters only, so it costs no Redis commands.

---

## Step 4d: Daily price history (GitHub Actions)

Yahoo Finance blocks Render's IPs, so daily price history (charts, technicals, forecasts, scores, NSE end-of-day prices) is fetched by a free scheduled workflow instead: `.github/workflows/sync-history.yml` runs `backend/scripts/sync_history.py` every weekday at 10:30 UTC (after the NSE close) and 22:30 UTC (after the US close). It fetches ~400 days of bars for:

- all tracked US **and** NSE stocks,
- two benchmarks (SPY, Nifty 50) for the paper-trading comparison chart,
- any stock outside the tracked list that someone added to a watchlist, alert or paper trade (up to 300; ones that fail three runs in a row are dropped).

The evening run also stores upcoming earnings and dividend dates (`scripts/sync_events.py`) for the watchlist page and the earnings card. A separate weekly workflow, **Market study** (`.github/workflows/market-study.yml`), recomputes the statistics for the `/study` page with the same `REDIS_URL` secret (1 Upstash command a week); run it once from the Actions tab after setting up. Cost: about one Upstash command per stock per run (~10K/month), ~3-5 MB of storage.

1. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**
2. Name `REDIS_URL`, value: the same `rediss://.../0` URL you set on Render.
3. **Actions → Sync price history → Run workflow** once to fill it immediately.

If a symbol is missing from the snapshot, US stocks fall back to Twelve Data (`TWELVEDATA_API_KEY`). GitHub pauses scheduled workflows in public repos after 60 days without commits; re-enable it from the Actions tab if history goes stale (`/health` → `market.last_live_source`).

---

## Step 5: Vercel (Frontend)

### 5a. Import Project

1. Go to https://vercel.com/new
2. Import your GitHub repo
3. Configure:
   - **Framework Preset:** Next.js (auto-detected)
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build` (default)
   - **Output Directory:** `.next` (default)

### 5b. Set Environment Variable

| Variable | Value |
|----------|-------|
| `BACKEND_URL` | `https://stockintel-api.onrender.com` |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional: front-end error tracking (Sentry free tier). The SDK is only downloaded when this is set. |

`BACKEND_URL` is the only required one. The `next.config.mjs` rewrite rule proxies `/api/*` to this URL.

### 5c. Deploy

Click **Deploy**. Vercel will build and assign a URL like `https://stockintel-xxx.vercel.app`.

### 5d. Update CORS on Render

Go back to Render → `stockintel-api` → Environment, update `CORS_ORIGINS` to match your actual Vercel URL (plain string, no brackets or quotes):
```
https://stockintel-xxx.vercel.app
```

Save changes, Render will auto-redeploy.

---

## Step 6: Verify

1. Hit `https://stockintel-api.onrender.com/health`, should return `{"status":"ok"}`
   (First request takes 30-50s if the service was sleeping)
2. Open your Vercel URL, dashboard should load
3. Click any stock → check that AI explanation loads (confirms Groq is working)
4. Check Upstash console → Commands tab → verify command count is ticking up (confirms Redis is working)
5. Check Neon console → verify tables were created (confirms Postgres working)

---

## What Changed in Code

All changes are already committed. Here's what was modified:

### `backend/app/adapters/ai.py`
Added `GroqAIProvider` class, 18 lines, uses the OpenAI SDK pointed at `https://api.groq.com/openai/v1`. Identical pattern to `OllamaAIProvider`.

### `backend/app/adapters/registry.py`
Added `groq` branch in `ProviderRegistry.ai`, returns `GroqAIProvider` when `AI_PROVIDER=groq` and `GROQ_API_KEY` is set.

### `backend/app/core/config.py`
- Added `"groq"` to `AI_PROVIDER` literal type
- Added `GROQ_API_KEY`, `GROQ_BASE_URL`, `GROQ_MODEL` settings
- Reduced refresh intervals:
  - `REFRESH_MARKET`: 300 → 900 (15 min, matches yfinance delay)
  - `REFRESH_NEWS`: 600 → 1800 (30 min)
  - `REFRESH_SENTIMENT`: 1800 → 3600 (60 min)
  - `REFRESH_SCORES`: 1800 → 3600 (60 min)

### `backend/.env.example`
Added Groq config block and commented-out cloud deployment section with Neon/Upstash URL templates.

---

## Cost Summary

| Service | Free Tier | Binding Constraint |
|---------|-----------|-------------------|
| Vercel Hobby | 100 GB BW, 100h functions | Non-commercial use only |
| Render Free | 750 instance-hours/mo | Sleeps after 15min (pinger prevents this) |
| Neon Free | 0.5 GB, 100 CU-hrs | Storage (seed data is ~2 MB, won't hit this) |
| Upstash Free | 256 MB, 500K cmds/mo | Commands (reduced intervals keep you at ~100K) |
| Groq Free | 30 RPM, 1K RPD | RPD (only hit by heavy manual use; watchlist recaps are cached one per list per day) |
| GitHub Actions | Unlimited minutes (public repo) | Scheduled runs pause after 60 days without commits |
| Web Push | Free (browser vendors' push services) | None; needs the VAPID keys above |
| Sentry (optional) | 5K errors/month | Errors only, no tracing |
| **Total** | | **$0/month** |

---

## Troubleshooting

**Dashboard empty / "No data" on first deploy:** This is expected. The startup warm-up and first `/health/warm` pings need a few minutes to fill the Redis cache with market data. The AI briefing also depends on cached market data, so it won't generate until the cache is populated. Just wait and refresh.

**yfinance 429 errors / "possibly delisted" in logs:** Yahoo Finance rate-limits requests from shared cloud IPs (Render, Railway, etc.). The fallback chain handles this, it retries, then falls through to Finnhub/Alpha Vantage. Once data is cached in Redis, subsequent requests don't hit Yahoo. This noise is heaviest during cold start and subsides within 20–30 minutes.

**Data or alerts not refreshing:** Check that the cron pinger is active. Render logs should show `livefeed.publish` and `alerts.background_check` lines every `REFRESH_MARKET` seconds. If the service is sleeping, nothing refreshes.

**Redis URL parsing error (`must specify one of the following schemes`):** The env var value in Render has the key name baked in (e.g. `REDIS_URL=rediss://...` instead of just `rediss://...`). Render already uses the key field, the value should only contain the URL itself.

**SSL errors with Upstash Redis:** Ensure URLs use `rediss://` (not `redis://`). If it still fails, append `?ssl_cert_reqs=required` to `REDIS_URL`.

**`sslmode` error on startup (`connect() got an unexpected keyword argument 'sslmode'`):** asyncpg doesn't support `sslmode`. Change `?sslmode=require` to `?ssl=require` in your `DATABASE_URL`.

**AI returns mock responses:** Verify `AI_PROVIDER=groq` and `GROQ_API_KEY` is set in Render env vars. Check Render logs for `groq.fallback` warnings.

**CORS errors in browser:** Update `CORS_ORIGINS` on Render to exactly match your Vercel URL (including `https://`). Use a plain string, not JSON brackets, the config validator handles both formats.

**Neon connection timeouts:** Neon scales to zero after 5 minutes of inactivity. First query after wake-up takes 1-3s. The app handles this gracefully, SQLAlchemy retries automatically.

**WebSocket disconnects:** If the pinger stops, Render sleeps the service, killing WS connections. The frontend's `useLiveFeed` hook auto-reconnects after 4s. Data will be stale during sleep periods but refreshes on wake.

**Google Trends 429 errors:** Google aggressively rate-limits `pytrends` from cloud IPs. The circuit breaker opens after 2 failures (600s cooldown). Sentiment falls back to StockTwits + mock data. Not fixable without a proxy, harmless for a portfolio project.
