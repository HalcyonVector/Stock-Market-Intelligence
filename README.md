# StockIntel: A Data Study of US and Indian Stocks, and What Savers Actually Keep

An analysis project that asks two practical questions with public market data. First, how did a broad set of US and Indian stocks actually behave over the past year: returns, volatility, drawdowns and how much they move together? Second, for an Indian saver choosing between FDs, PPF, index funds and stocks, what return is left after tax and inflation? Daily prices for 198 tracked stocks (125 US, 73 NSE) plus benchmarks are collected twice a day, cleaned, and joined with mutual fund NAVs, government savings rates, official economic release dates, analyst ratings, insider filings, news and earnings calendars. A weekly job recomputes the statistics behind the Findings and tests how far they hold up over ten years, which the Market Study page presents as an article; the rest of the dashboard (screeners, a portfolio optimizer, stress tests, a strategy backtester, and calculators) turns the findings into decisions.

Built with Python (pandas, NumPy, SciPy, statsmodels), FastAPI, PostgreSQL, Redis, Next.js and Recharts, on public data (Yahoo Finance via yfinance, Finnhub, Twelve Data, AMFI NAVs via mfapi.in, FRED) with scheduled GitHub Actions pipelines.

> **What it's for:** see what the data says about risk and return in US and Indian markets, compare savings options by what you actually keep, and test your own ideas (a watchlist, a portfolio, a trading rule) against real history before trusting them.

**Live demo:** [stock-market-intelligence-sable.vercel.app](https://stock-market-intelligence-sable.vercel.app)

![Dashboard: S&P 500 and Nifty 50 candlestick charts, one line per stock for all 198 stocks over the past year, a price list of large companies, and a strip comparing the two markets](docs/screenshots/overview.png)

![Market Study: the past year as one line per stock, US stocks running left and Indian stocks running right from a shared starting point, with each market's median on top](docs/screenshots/market-study.png)

---

## Disclaimer

**This project is for education and analysis only. It is not financial, investment or tax advice.** Nothing here is a recommendation to buy, sell or hold any security. Scores, forecasts and "opportunity" rankings are outputs of simple statistical models and can be wrong. Market data comes from public APIs and can be delayed, incomplete or incorrect, and tax rules are simplified. No brokerage account is connected and no real trades are placed. See Honest Limitations for specifics.

---

## Findings

Numbers below are from 18 Dec 2025 to 18 Dec 2026 (260 trading days) unless stated, using adjusted daily closes for the tracked universe. The [Market Study page](https://stock-market-intelligence-sable.vercel.app/study) always shows the latest week. Medians are across stocks in each market.

**The past year**

| Measure | US (125 stocks) | India (73 NSE stocks) |
|---|---|---|
| Median 1-year return | **+9.2%** | **+7.4%** |
| Share of stocks that rose | 61% | 60% |
| Median annualised volatility | 34.4% | 26.4% |
| Median maximum drawdown | -27.6% | -25.6% |
| Average correlation between stocks | 0.13 | 0.25 |
| Benchmark | S&P 500 ETF (SPY) +7.5% | Nifty 50 -0.3% |

- **The medians are close; the spreads are not.** US stocks swung 30% more than Indian ones and produced nearly all of the extreme winners and losers.
- **Even a positive year contains deep falls.** The median stock in both markets fell more than 25% from a peak at some point.
- **The biggest outlier is real.** Moderna's +682% includes a 177% day on 19 Aug 2026, after a [positive late-stage melanoma vaccine result](https://pbs.org/newshour/health/moderna-shares-surge-after-it-says-experimental-mrna-cancer-treatment-passed-key-test). Every stock with a move that size is flagged and checked for a jump that reverses, the usual sign of a bad price.

**Does one year generalise?** (1-year windows ending 29 Dec 2017 to 18 Dec 2026)

- **Neither market usually wins.** The typical US stock beat the typical Indian one in **47%** of 109 monthly windows, and in 3 of the 10 separate years. Measured in dollars, which charges India for the weaker rupee, the US share is 57%.
- **The US is not reliably the riskier market either.** Its median stock was more volatile in only 52% of the windows, so this year's gap is not a rule.

**Does Wall Street set India's next day?**

- **A little.** The S&P 500's day and the Nifty's next session correlate at **0.26** over ten years (95% range 0.18 to 0.34), which explains about 7% of the Nifty's daily moves. On the same calendar date the two markets look unrelated (0.01), because the NSE closes before New York opens.
- **One quarter carried this year's result.** The past year gives 0.24 (0.07 to 0.39), but without its strongest quarter it falls to 0.11 (-0.08 to 0.28), which can't be told apart from no link.
- **The move lands at the open.** The S&P 500's day correlates at **0.35** with the Nifty's opening gap and -0.04 with the rest of the session, so it is priced in before anyone can trade on it.
- **Every Indian sector tested shows it over ten years,** from Technology (0.27) down to Healthcare (0.13).

**Can a tuned trading rule beat holding?**

- **Not these four.** Settings picked on two years of prices were traded on the next six months, then re-picked and repeated. Across 191 stocks the tuned rules returned a median 2.5 to 7.5% a year against **16.3%** for holding, beat holding on 16 to 27% of stocks, and beat their own default settings on 42 to 52%.
- **Most of the edge was hindsight.** The RSI and Bollinger rules earned about 17% a year on the data they were tuned on and about 7% on data they had not seen.

**Saving and investing in India**

- **A 7% bank FD in the 30% slab loses money in real terms (-0.1% a year)** once 5% inflation is counted, while PPF at 7.1% tax-free keeps +2.0% a year. The headline rate ranks them almost equally; the after-tax, after-inflation rate does not. This is what the After Tax and Inflation tab computes for every instrument.
- **Direct mutual fund plans beat Regular plans of the same fund by 0.51 to 0.85 percentage points a year**, measured from AMFI NAVs over five years: Parag Parikh Flexi Cap 12.51% vs 11.66%, HDFC Flexi Cap 19.15% vs 18.37%, UTI Nifty Next 50 Index 12.53% vs 12.02%. The fund and its holdings are identical; the gap is the distributor commission inside the Regular plan's expense ratio.

**Data quality: what the pipeline had to fix**

- **The free US quote feed reports zero volume for every stock.** Finnhub's free quote endpoint has no volume field, so "volume vs average" and unusual-activity detection silently read 0 for every US stock. Volume and the 20-day average are now taken from the daily history instead.
- **No free source gives live NSE quotes to a cloud server.** Yahoo blocks requests from Render's IP range, and the keyed APIs cover US listings only. Indian prices therefore come from the scheduled history sync: the latest close, plus a delayed midday snapshot during the session, and every such price is labelled.
- **A fallback that "succeeds" with fake data hides outages.** The original Yahoo adapter returned sample data instead of raising an error, so the provider chain never tried the next source and the site showed plausible but invented prices. The API now counts sample data served (`mock_served` on `/health`), refuses to fire alerts or fill paper trades on it, and badges it in the UI. Adding 38 stocks later showed the gap in that check: until their first sync, the heatmap drew them at sample prices and their charts and backtests ran on an invented history. The API no longer invents a history at all, and market-wide views leave out any stock without a real price.
- **Tickers change under you.** Four tracked symbols were renamed or split during the year (SQ to XYZ, LTIM to LTM, MAZAGON to MAZDOCK, and Tata Motors demerging into TMPV and TMCV), each silently turning into missing data until the symbol map was updated.
- **Some dashboard cards were filling gaps with invented data.** Insider Activity topped itself up with generated trades when real filings were scarce, and labelled stock grants and option exercises as "buys"; "Top Analyst Picks" turned the app's own score into Strong Buy and Sell labels; the economic calendar guessed release dates; sector "net institutional flow" was always zero because the free quotes carry no market cap. Each now uses real data (SEC Form 4 codes, Finnhub analyst recommendation trends, FRED release dates, today's average move and breadth) or shows less rather than guessing.
- **An AI summary fills gaps with plausible reasons.** The market briefing explained its picks with facts that were never in its data, and repeated a 0.0% for every sector because a field had been renamed. It now receives the real sector averages, breadth and scores, and is told to report numbers without giving causes.
- **One stock can distort a sector average.** Portfolio attribution first compared each stock with the equal-weighted average of its tracked sector peers, which put Healthcare 46 points ahead of the market, mostly because of Moderna. It now uses the S&P 500 sector funds and NSE sector indices, where Healthcare is 12 points ahead.
- **Retries that always failed.** Yahoo batch downloads sometimes lose a ticker. The retry worked, but a single-ticker table labels its columns in the other order, so its data was read as empty and the stock quietly dropped out of the study.
- **Scheduled jobs don't run on schedule.** Across ten measured runs, GitHub started this repo's scheduled sync 3.6 to 10.5 hours late. The "midday" NSE run is scheduled at 02:00 UTC so that, with typical delays, it lands inside the 03:45 to 10:00 UTC trading session.

---

## Features

### Market Analysis

- **Market Study:** the Findings as an interactive article, recomputed weekly: every stock's year on one chart, 1-year windows over the past decade, the US-to-India link with 95% ranges by sector, one dot per stock in each sector, tuned strategies against holding, the savers' comparisons, a sample check and the weekly history.
- **Dashboard:** AI market briefing generated from the day's movers, sector rotation and discovery scores; fear and greed gauge built from breadth, momentum and, when there are real posts to read, retail sentiment; movers by gain, loss and volume; opportunity radar; news from seven financial feeds sorted by publish time.
- **Heatmap:** sectors and stocks sized by market cap and coloured by daily change.
- **Screener:** filter all 198 stocks by price change, RSI, volume ratio, P/E, market cap and sector, with preset strategies. Stocks missing a figure are counted, not hidden.
- **Search any stock:** any US, NSE or BSE listing, not only the tracked 198; untracked stocks join the daily history sync once someone adds them to a watchlist.
- **Data provenance on every price:** each quote is tagged live, delayed, end-of-day or sample, and the UI badges anything that is not live.
- **Global Cues:** last night's S&P 500 move, how often the Nifty 50 followed after US days like it, and the last 12 pairs of sessions side by side.
- **Market desk:** the dashboard opens on S&P 500 and Nifty 50 candlestick charts with their largest daily moves marked, the past year of all 198 stocks, your watchlist, and a map of US stocks by company size.
- **Adaptive dashboard:** eleven cards by default and two more under Customize, where cards can be dragged (or moved with arrow buttons) into any order; whatever combination and order is chosen, cards are packed into balanced rows sized to their content, so nothing is cut off or left mostly empty.
- **Context cards:** Wall Street analyst consensus (with monthly upgrades and downgrades), US insider filings classified by SEC transaction code, official US economic release dates with the S&P 500's measured average move on past release days, and sector rotation by momentum, average move and breadth.

### Stock Research

- **"Why is it moving?":** an AI explanation of the day's move grounded in price, volume, technicals and recent headlines, with the evidence it used and a confidence level.
- **Technicals, fundamentals and a SARIMA forecast** with 80% and 95% intervals (falls back to a linear and Holt smoothing ensemble when the fit doesn't converge).
- **Risk profile:** the stock's 1-year return, volatility and worst drawdown next to its benchmark and its sector's median stock, plus beta and correlation with the benchmark.
- **Upcoming earnings and dividend dates**, synced daily.
- **Compare up to six stocks:** relative performance, a correlation matrix of daily returns, how each did in the S&P 500's and Nifty's worst week, technicals and fundamentals.

### Portfolio Analysis

- **Import your holdings:** upload a broker CSV (Zerodha, Upstox, or any file with symbol, quantity and average cost). It is parsed in the browser; only tickers and quantities are sent to be priced, and nothing is stored.
- **Optimizer:** mean-variance optimisation (SciPy SLSQP) with an efficient frontier, five allocation strategies, a 2,000-path Student-t Monte Carlo, a correlation matrix, six historical crash stress tests and a rebalancer that works from the shares you own.
- **Return attribution:** splits the past year into what the market did, what the sectors added and what the stocks themselves added, for the whole portfolio and each holding, using imported weights or any of the optimised mixes.
- **Strategy tester:** backtest RSI, MACD, moving-average and Bollinger rules with equity curves, Sharpe ratio, maximum drawdown and alpha against buy-and-hold. Results are shown after trading costs (STT, stamp duty, exchange and SEBI fees with GST for NSE stocks; slippage for both markets) and, for NSE stocks, Indian capital-gains tax, with the before-cost figures alongside. A walk-forward test then shows what the rule would have earned if its settings had only ever been chosen on past data.
- **Paper trading:** virtual USD and INR accounts at real (delayed) prices, with a daily performance chart against the S&P 500 or Nifty 50 rebuilt from the trade log.

### Saving and Investing (India and US)

- **45 instruments** (33 Indian, 12 US) with official government small-savings rates for the current quarter, a warning once that quarter has ended, and live trailing returns for 12 mutual fund categories from AMFI NAVs.
- **After tax and inflation:** what each instrument returns after your tax slab and inflation, in today's money.
- **My mutual funds:** track the funds you hold at the latest NAV, with 1, 3 and 5-year returns and a NAV history.
- **XIRR from transactions:** read a fund transaction CSV in the browser (Date, Scheme or AMFI code, Amount, Units, Type), value each fund at the latest NAV and compute XIRR per fund and overall, so SIP returns account for when each instalment went in. A sample built from the monthly NAVs of two real funds shows how it works without a file.
- **Calculators:** SIP with step-up, lump sum vs spreading out, FD or CD ladder, goal planner with saved goals and an emergency-fund preset, allocation builder, and an AI Q&A for beginners.
- **Learn the basics:** six short lessons and a searchable glossary of every term the app uses.

### Watchlists and Alerts

- **Watchlists** with live quotes, upcoming earnings and dividend dates, and a weekly recap (five-day moves plus a short AI summary).
- **Price alerts** checked in the background each market refresh, delivered as Web Push notifications to phone or desktop even with the site closed.
- **No accounts:** each browser gets an anonymous identity, and a one-time code (or QR code) links a second device to the same data.

### UI

Dark trading-screen layout with every page in one top menu, a US / India / Global market switch and `Ctrl-K` search. Installable as an app. Works at phone width, respects reduced-motion settings, shows a retry state instead of loading forever, and explains every metric in a tooltip.

---

## Data Source

| Source | Type | API Key? | What It Provides |
|--------|------|----------|-------------------|
| [Yahoo Finance](https://finance.yahoo.com) via [yfinance](https://github.com/ranaroussi/yfinance) | Python library, run in GitHub Actions | No | ~400 days of daily OHLCV for US and NSE stocks, benchmarks and sector indices (ten years for the weekly study); earnings and dividend dates |
| [Finnhub](https://finnhub.io) | REST | Yes | US real-time quotes, symbol search, company profiles, basic fundamentals, company news |
| [Twelve Data](https://twelvedata.com) | REST | Yes | Backup US daily history for symbols the sync missed |
| Finnhub recommendation trends and insider transactions | REST | Yes (same key) | Monthly analyst rating counts; SEC Form 4 insider filings |
| [FRED](https://fred.stlouisfed.org/docs/api/fred/) (St. Louis Fed) | REST | Yes (free) | Official release calendar for CPI, jobs, GDP, PCE, PPI, retail sales, housing starts and jobless claims |
| Federal Reserve | Published schedule | No | FOMC meeting dates (next year's marked tentative) |
| [mfapi.in](https://www.mfapi.in) (AMFI NAV files) | REST | No | Daily NAV history for every Indian mutual fund scheme |
| [NSE index constituents](https://archives.nseindia.com/content/indices/ind_nifty50list.csv) | CSV | No | Today's Nifty 50 members, for the selection check in the Market Study |
| [Wikipedia: S&P 100](https://en.wikipedia.org/wiki/S%26P_100) (MediaWiki API) | REST | No | Today's S&P 100 members, for the same check |
| [US Treasury FiscalData](https://fiscaldata.treasury.gov) | REST | No | Treasury bill rates |
| India Ministry of Finance notifications | Curated quarterly | No | Small-savings rates (PPF, SCSS, SSY, NSC, KVP, POMIS and others) |
| WSJ, CNBC, Economic Times, Mint, Business Standard, Moneycontrol | RSS | No | Market headlines with publish times |
| Reddit, StockTwits, Google Trends | REST | Reddit: yes | Tone and posts a week (StockTwits, Reddit), growth in searches (Trends) |
| [Groq](https://groq.com) (gpt-oss-120b) | LLM API | Yes | Briefings, "why is it moving" explanations, research summaries, watchlist recaps |

**Cleaning and joining:** daily bars are stored per symbol and rejected when older than five days; quotes from all sources are normalised to one schema with a source tag; NSE symbols are stored without the `.NS` suffix for tracked stocks and with it for others, so the two never collide; renamed tickers are remapped; Indian and US prices are kept in their own currency and never converted. Mutual fund returns use Growth-option NAVs (IDCW NAVs drop at each payout and would understate returns).

---

## Tech Stack

| Layer | Technology | Details |
|-------|-----------|---------|
| **Analysis** | pandas, NumPy, SciPy, statsmodels | Returns, volatility, drawdowns, correlation, block-bootstrap ranges (`scripts/market_findings.py`, `study_long.py`), walk-forward tests, SLSQP optimisation, Monte Carlo, SARIMA |
| **Data pipeline** | GitHub Actions + yfinance | Scheduled history and events sync into Redis (twice a day plus a midday NSE run) and a weekly Market Study job |
| **API** | FastAPI (async Python) | Provider fallback chain with circuit breakers, caching, OpenAPI docs at `/docs` |
| **Storage** | PostgreSQL (Neon), Redis (Upstash) | Watchlists and paper trades in Postgres; price history, quote cache and alerts in Redis |
| **AI** | Groq (gpt-oss-120b) or local Ollama | OpenAI-compatible API, auto-switches if a model is retired |
| **Frontend** | Next.js 15, React 19, TanStack Query, Recharts, Tailwind | Dashboard, charts and calculators |
| **Notifications** | Web Push (VAPID) + service worker | Price alerts with the site closed |
| **Testing** | pytest, Playwright | Unit and API tests; browser smoke tests at desktop and phone sizes |
| **Hosting** | Vercel (web), Render (API) | See `docs/DEPLOY-FREE-TIER.md` |

---

## Prerequisites

- **Python 3.12+**: [Download here](https://python.org/)
- **Node.js 20+**: [Download here](https://nodejs.org/)
- **Docker Desktop** (optional, for the one-command local stack): [Download here](https://www.docker.com/products/docker-desktop/)
- **Ollama** (optional, for local AI): [Download here](https://ollama.ai/)

---

## Quick Start

### Docker (one command)

```bash
docker compose -f infra/docker-compose.yml up --build
```

Opens the web UI on http://localhost:9000 and the API docs on http://localhost:8000/docs. It starts in **mock mode**: no API keys, deterministic sample data, everything clickable.

### Without Docker

```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

```bash
cd frontend
npm install
npm run dev
```

Set `DATA_MODE=live` and add the keys in `backend/.env.example` to use real data. To fill the price history yourself (normally done by GitHub Actions):

```bash
cd backend && REDIS_URL=redis://localhost:6379/0 python -m scripts.sync_history
```

### Reproduce the Findings

```bash
cd backend && python -m scripts.market_findings          # summary
cd backend && python -m scripts.market_findings --json   # full numbers
cd backend && python -m scripts.market_findings --long 10y # adds the ten-year tests
```

It downloads adjusted daily closes for the tracked universe and both benchmarks, recomputes every market statistic in Findings for the trailing year (or `--period 2y`, etc.), and fetches the Direct vs Regular fund returns from AMFI NAVs. No API keys needed. Results move with the window, so rerunning on a later date gives that year's numbers.

---

## Project Structure

```
StockIntel/
├── backend/
│   ├── app/
│   │   ├── adapters/        # Data sources: yfinance, Finnhub, Twelve Data, Alpha Vantage, RSS,
│   │   │                    #   history snapshot reader, fallback chain, sample data
│   │   ├── api/routes/      # FastAPI routes (market, stocks, portfolio, invest, alerts, paper, ...)
│   │   ├── services/        # Analysis: portfolio optimiser and attribution, backtester and
│   │   │                    #   walk-forward test, forecast, technicals,
│   │   │                    #   safe-invest maths, mutual funds, holdings, digest, alerts, push
│   │   ├── scoring/         # Discovery score engine and indicators
│   │   ├── models/          # SQLAlchemy models
│   │   └── main.py          # App, background refresh loop, caching headers
│   ├── scripts/
│   │   ├── sync_history.py  # Daily bars for the universe, benchmarks and watchlist extras
│   │   ├── sync_events.py   # Earnings and dividend dates
│   │   ├── market_findings.py # Recomputes the Findings; --store feeds the Market Study page
│   │   ├── study_long.py    # Ten-year windows, link tests, outlier checks, weekly history
│   │   └── gen_vapid.py     # Keys for Web Push
│   └── tests/               # pytest suite
├── frontend/
│   ├── src/app/             # Pages: dashboard, heatmap, screener, stock, portfolio, invest, learn, ...
│   ├── src/components/      # Dashboard cards, charts, calculators, portfolio tools
│   ├── src/lib/             # API client, CSV parser, push helpers
│   └── e2e/                 # Playwright smoke tests and screenshot script
├── db/schema.sql            # PostgreSQL schema
├── infra/docker-compose.yml # Local stack: Postgres, Redis, API, web
├── .github/workflows/       # CI (tests, build, browser tests) and the data sync schedule
└── docs/                    # Architecture, API, deployment guide, screenshots
```

---

## Architecture

```
                 GitHub Actions (scheduled)
          yfinance: daily bars + earnings/dividends
          02:00 UTC NSE midday · 10:30 UTC NSE close · 22:30 UTC US close
          weekly: market statistics for the Market Study page
                            │
                            ▼
   Finnhub ──┐        ┌──────────┐        ┌──────────────┐
   Twelve ───┼──────► │  Redis   │ ◄────► │   FastAPI    │ ◄── Groq LLM
   RSS/news ─┤        │ history, │        │ fallback     │
   mfapi.in ─┘        │ quotes,  │        │ chain, maths,│ ◄── Postgres
                      │ alerts   │        │ refresh loop │     (watchlists,
                      └──────────┘        └──────┬───────┘      paper trades)
                                                 │ JSON (edge-cached)
                                                 ▼
                                        Next.js dashboard
                                     (Vercel) + Web Push
```

- **History first, APIs second.** Daily bars come from the scheduled sync; live APIs are only asked for what the snapshot can't answer (US intraday quotes, search, profiles). Every price carries its source.
- **One process.** The API runs a market-aware refresh loop (every 30 minutes in session, backing off when markets are closed) that updates quotes, publishes live-feed events and checks price alerts. A keep-alive pinger refreshes the dashboard snapshots.
- **Cheap on shared quotas.** All quotes live in one shared Redis key read at most once a minute; AI outputs are cached per day; public endpoints are cached at the edge.

---

## Testing

- **Backend:** 164 pytest tests covering the scoring engine, optimiser, return attribution, backtester, walk-forward test, long-run study, forecast fallback, safe-invest maths, provider fallbacks and source tagging, history snapshots, alerts, paper trading and its equity curve, push, search, mutual fund returns, broker holdings, device linking, insider classification, analyst consensus, the economic calendar, earnings dates and the stock risk profile.
- **Layout:** a test lays out all 8,191 possible dashboard card combinations and fails if any row doesn't fill its width, cuts a card off, leaves a card more than 120px blank or stretches a list across the page.
- **Browser:** Playwright smoke tests (29 runs across desktop and phone sizes) that open every page, fail on any uncaught error or sideways scrolling, and walk through creating a watchlist, the after-tax table, saved goals, search, a broker CSV import and linking a second device.
- **CI** runs both on every pull request, plus a type check, lint and production build.

```bash
cd backend && DATA_MODE=mock python -m pytest -q
cd frontend && npx playwright test   # with the API and `npm start` running
```

---

## Honest Limitations

- **Survivorship and selection bias.** The 198 tracked stocks are every S&P 100 and Nifty 50 company plus other well-known names, not an index's historical membership. Against the index members alone, the US list is more volatile (34.4% vs 30.6%) with a similar median return (9.2% vs 10.3%), and the Indian list is close on both. The ten-year results use today's names throughout, which flatters every past return and makes holding look better against the trading rules, because companies that failed or shrank are missing.
- **Overlapping windows are not independent.** 109 monthly windows over the decade hold about 10 separate years of information.
- **Attribution assumes every stock should move one for one with its market.** A high-beta stock's extra market risk therefore shows up under sector or stock. It uses price returns, so dividends are left out, and some Indian stocks have no matching sector index.
- **Prices are delayed, and Indian prices are not live.** US quotes are around 15 minutes delayed; NSE prices are the last close or a delayed midday snapshot, and the midday run depends on GitHub's scheduling, which can be hours late.
- **Same-day correlations across time zones understate the link** between US and Indian markets (see Findings).
- **Tax maths is simplified:** India's new regime only, interest taxed yearly, no surcharge or cess, one LTCG exemption per redemption. Treat it as a comparison tool, not a tax calculation.
- **Models are deliberately simple.** The SARIMA forecast, discovery scores and fear and greed gauge are illustrations, not predictions; backtest costs use one discount broker's published NSE delivery charges and a flat 0.05% slippage, and US results deduct no tax because it depends on where the investor lives.
- **Some cards depend on rate-limited or unofficial sources** (Google Trends, Reddit, StockTwits). When they fail, the sentiment cards, scores and AI text say there is no sentiment data; nothing is estimated. When the AI service is at its daily request limit, the write-ups say so.
- **Holdings and goals in Safe Invest live in the browser**, so they don't follow a linked device, and anonymous identities are lost if browser storage is cleared without linking another device first.

---

## Suggested Future Features

- Index-membership history to remove survivorship bias from the market statistics.
- Beta-adjusted attribution, so extra market risk is separated from stock picking.
- Read the CAMS/KFintech Consolidated Account Statement PDF directly (the transaction CSV import already computes XIRR).

---

## Author

**Sagnik**

GitHub: [@HalcyonVector](https://github.com/HalcyonVector)

---

## License

MIT. See [LICENSE](LICENSE).
