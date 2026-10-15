# FlipDeck — TCG Price Arbitrage Platform

> **Buy low. Sell high. Every card, every market.**

A price-tracking and arbitrage web app for trading card games — **Magic: The
Gathering, Riftbound, Yu-Gi-Oh!, Pokémon, and Disney Lorcana** — built for
flippers: sortable inventories, alert rules, push notifications, and **one-click
buy/sell approvals** driven by moving prices.

This repo contains both the **concept package** (pitch, features, tech notes,
HTML mockups) and a **working Next.js implementation** of it.

It also hosts **TES Tools** (`/tools`) — the friends-facing Turn'em Sideways
content platform: decklist plates, price lookup + social graphics, YouTube
packaging prep, Riftbound space audits, and long-form → shorts. It runs on this
machine behind Cloudflare Tunnel + Access with R2 as the file store; setup and
operations live in [docs/TES-TOOLS-OPS.md](docs/TES-TOOLS-OPS.md).

---

## Quickstart

> **Prerequisite:** Node.js ≥ 18.18. This project was authored in an environment
> without Node, Postgres, or Redis installed, so it ships with **SQLite** (via
> Prisma) and **in-memory** queue/rate-limiting so it runs with zero external
> services. See [Substitutions](#substitutions-vs-the-spec) below.

```bash
npm install          # installs deps and runs `prisma generate` (postinstall)
npm run setup        # prisma db push + seed the demo (60-card inventory, rules, approvals)
npm run dev          # http://localhost:3000  → logged in as the demo user "Sam"
```

That's it — the dashboard, inventory, card pages, and two pending approvals are
live immediately with realistic mock price history. No API keys required.

Optional, in a second terminal:

```bash
npm run worker       # background price-ingest loop (or click "↻ Refresh prices" in the app)
npm test             # unit tests: delta/spread math, fees, alert eval, expiry
```

### SQLite and the two-process setup

Running `npm run worker` next to `npm run dev` means **two OS processes write
the same SQLite file**. To keep the worker's per-minute write burst from
failing web actions with `SQLITE_BUSY` ("database is locked"), the shared
Prisma client (`src/lib/db.ts`) automatically runs `PRAGMA journal_mode=WAL`
(persists in the db file, so readers and the writer no longer block each
other) and `PRAGMA busy_timeout=5000` (a blocked writer waits up to 5 s for
the lock instead of erroring) on startup. `busy_timeout` is per-connection, so
`?connection_limit=1` on `DATABASE_URL` is recommended (see
[`.env.example`](.env.example)) — it pins Prisma to the single connection the
pragma was applied to.

---

## What's implemented

Delivered in the five increments from the build prompt:

1. **Schema + seed + mock provider** — Prisma models, a seeded demo (5 games,
   ~200 cards, 90 days of price history, cached stats), and a `PriceProvider`
   mock that random-walks prices so everything works without API keys.
2. **Inventory + dashboard (read-only core)** — mark-to-market portfolio value,
   unrealized P/L, top movers with sparklines, a fully sortable/filterable
   inventory table with fuzzy search, bulk actions, and CSV import/export.
3. **Alert engine + notifications** — a rule evaluator (threshold, % move,
   spread, new-low, cooldown) run by a worker tick, behind a `NotificationService`
   interface (Web Push adapter + console fallback), respecting quiet hours.
4. **Approvals flow** — fired rules create `TradeProposal`s; Approve/Decline are
   single-tap with a 5-second undo; proposals expire (default 30 min) and show
   "you missed / you dodged" hindsight; execution opens a compliant deep link.
5. **Real provider adapters behind env flags** — Scryfall (MTG), YGOPRODeck
   (Yu-Gi-Oh!), pokemontcg.io (Pokémon), Lorcast (Lorcana); Riftbound stays on
   the mock. Each falls back to the mock on any miss.

### Pages
Dashboard · Inventory · Card detail · Alerts & Approvals · Settings · Watchlist ·
Spread Scanner · Sign-in. Every page has empty / loading / error states and is
mobile-responsive; the approvals screen is phone-first.

### Accessibility
Deltas are **never color-only** — always a signed number + arrow with a
screen-reader label (see [`src/components/Delta.tsx`](src/components/Delta.tsx)).
Tables are keyboard-sortable with visible focus; charts are single-axis.

---

## Substitutions vs. the spec

The build prompt says: *"If any of these are unavailable in the environment,
substitute the closest equivalent and say so."* Node/Postgres/Redis were not
available, so:

| Spec | Shipped | How to switch to the spec'd tech |
|---|---|---|
| PostgreSQL | **SQLite** via Prisma | Set `datasource.provider = "postgresql"` in `prisma/schema.prisma`, point `DATABASE_URL` at Postgres, `npm run db:push`. Schema avoids SQLite-only compromises elsewhere. |
| Redis (queue + rate limit) | **In-memory** adapter behind an interface (`src/lib/queue`) | Implement the same interfaces against Redis and swap the exports in `src/lib/queue/index.ts` (gated on `REDIS_URL`). |
| Web Push | **Console/log** adapter default; Web Push when `VAPID_*` set | Generate keys: `npx web-push generate-vapid-keys`, set `VAPID_*` + `NEXT_PUBLIC_VAPID_PUBLIC_KEY`. |
| Auth (magic-link + Google) | **Cookie sessions + dev magic-link** (URL logged to console); Google OAuth when `GOOGLE_*` set; **demo auto-login** in dev | Set `SMTP_URL` for real email; set `GOOGLE_CLIENT_ID/SECRET`; set `DISABLE_DEMO_AUTOLOGIN=1` to require real sign-in. |
| Cron worker | **`npm run worker`** loop + `POST /api/worker/tick` | Point any scheduler at the endpoint (guard with `WORKER_TRIGGER_KEY`). |

Every substitution is a **pluggable adapter behind an interface** — exactly the
extension seams the brief asks for (notifications, execution, providers, queue).

---

## Architecture

```
Provider adapters ─┐  (mock, Scryfall, pokemontcg, YGOPRODeck, Lorcast)
                   ▼
            Worker tick  ── append-only PricePoints ─► Stat engine (deltas/spread/liquidity)
        (src/lib/worker)                                     │
                   │                                         ▼
                   │                                   Rule evaluator ─► TradeProposal + NotificationLog
                   ▼                                         │                     │
            (npm run worker /                                ▼                     ▼
             ↻ Refresh prices)                         Notification svc       Approvals UI
                                                     (WebPush | console)   (approve/decline/undo)
                                                                                   │
                                                                                   ▼
                                                                    Execution layer (per-marketplace)
                                                                    deep-link mode │ api mode
```

- **Pure, unit-tested core** (no I/O): `src/lib/math.ts`, `fees.ts`, `stats.ts`,
  `portfolio.ts`, `alerts/evaluate.ts`, `alerts/expiry.ts`. Tests live beside
  them (`*.test.ts`).
- **Append-only price history** — `PricePoint` is never overwritten; `MarketStat`
  is a derived cache recomputed each tick, so rule eval is `O(rules)`.
- **Execution is per-marketplace** with a documented mode. No v1 marketplace
  permits automated ordering within ToS, so every adapter uses **deep-link mode**
  ("execute" = open a prefilled listing/checkout, human in the loop). Flip a
  marketplace's `executionMode` to `"api"` only where legitimately supported.

### Key directories
```
prisma/            schema.prisma, seed.ts
src/lib/           pure logic, providers, notifications, queue, execution, worker, auth
src/app/           App Router pages, server actions (actions/), API routes (api/)
src/components/    Delta, charts, tables, ApprovalCard, forms, shell
mockups/           the original HTML design mockups
```

## Environment variables

Dev defaults live in a committed `.env` (no real secrets) so the demo runs after
clone. See [`.env.example`](.env.example) for the full list — providers, VAPID,
Google OAuth, SMTP, the worker cadence, and the social-post credentials.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Start the app |
| `npm run setup` | `prisma generate` + `db push` + seed |
| `npm run seed` | Re-seed the demo (idempotent) |
| `npm run worker` | Run the ingest loop (`--once` for a single tick) |
| `npm test` | Unit tests (Vitest) |
| `npm run db:studio` | Prisma Studio |
| `npm run social:compile` | Render six 1920×1080 five-by-three movers walls — 3 gainer + 3 drop pages, 15 cards each (`-- --weeks N`, `-- --game <slug>`) |
| `npm run social:preview` | Render the daily-movers graphic + tweet text, post nothing |
| `npm run social:video` | Render the 20s animated movers MP4 (Remotion), post nothing |
| `npm run social:daily` | Render **and post** today's movers to X/Twitter, then exit |
| `npm run social:loop` | Long-running poster — posts daily at `SOCIAL_POST_TIME` |
| `npm run video:studio` | Open Remotion Studio to preview/edit the video composition |

## Daily social post

`src/lib/social/` renders a 1080×1920 movers graphic for one game (default:
Riftbound) and posts it to an X/Twitter account with a summary tweet. The
board is **6 Top Gainers + 6 Top Drops** as slim rows with a 2-week sparkline;
each card carries a Playable/Collectable chip (`classifyCard`). The video
features 3 gainers + 1 drop as scenes and recaps the full 6↑/6↓ in two columns.
Headline numbers are TCGplayer **market price** (`priceType: "market"`); low
prices are stored but only feed spread math.

**Move metric — most-recent weekly average.** Ranking and display use the
week-over-week *average* price move (`weeklyAverageMovePct` in `chart.ts`: the
mean daily close over the last 7 days vs the prior 7), not the single-day 24h
delta — it smooths daily noise. This needs a fortnight of history, so
`npm run riftbound:sync -- --days 21` backfills three weeks (the default sync
is now shorter — pass `--days 21` when you want the weekly metric to have full
windows from day one).

**Play-frequency prioritization (Rift Registry).** Movers are ranked by price
move **weighted by competitive play frequency**, so meta staples beat
collectable/promo price outliers (a $123 promo spike gets demoted below a
played $18 staple). Play data comes from the sister project **Rift Registry**
(`riftregistry.com`, source `sammor327/riftregistry`) via its public data
endpoints — `src/lib/social/riftRegistry.ts` fetches the last 3 events'
top-card tables and aggregates each card's share-of-field. The priority is
`|move| × (0.3 + 10 × playScore)`, so an unplayed card counts ~0.3× its raw
move; a heavily-played card counts up to ~13×. Cheap cards are floored out
(`SOCIAL_MIN_PRICE`, default $3) so penny-stock % noise never leads. Tunable
via `SOCIAL_PLAY_BOOST` / `SOCIAL_MIN_PRICE`; `RIFT_REGISTRY_URL` overrides the
source (falls back to the sibling repo on disk, then a local cache, then
neutral — so the post always renders). `npm run riftbound:sync` also unions
every recent-meta staple into the tracked catalog so cheap-but-played cards can
surface.

**Branding:** the output carries the **Turn'em Sideways** brand — the BlueGreen
colorway logo, **Akzidenz-Grotesk Next** type, and the brand's own background
plates (`public/brand/bg/GenericBG1–3.png`: dark grain + glowing arrows),
cover-cropped to portrait with per-plate anchors (see `PLATES` in
`src/lib/social/brand.ts`). Colors: `#11b6fb → #1bef19` gradient; solid
accents use the blue so the brand green never collides with the semantic
"price up" green. ⚠️ Akzidenz-Grotesk Next is a licensed typeface — keep the
repo private or pull `public/brand/fonts/` out of git before open-sourcing.
Missing brand assets degrade gracefully (text wordmark, system fonts, plain
background).

**Real Riftbound data:** `npm run riftbound:sync` replaces the demo Riftbound
catalog with the real one from [tcgcsv.com](https://tcgcsv.com)'s TCGplayer
mirror (category 89): the top 200 singles by market price, with real names,
sets, collector numbers, rarities, finishes, art, and `tcgplayerId`s — plus
**8 days of real daily price history** backfilled from tcgcsv's archives
(`--days N` to change). From then on the worker keeps prices current through
the `tcgcsv` provider (`PRICE_PROVIDER_RIFTBOUND="tcgcsv"` in `.env`), which
refreshes once daily upstream, dedupes unchanged prices, and — unlike the
other games — never falls back to mock data. Re-run the sync after any
`npm run seed` (seeding restores the fictional demo catalog). The other four
games remain on the mock provider unless their env flags are flipped.

**Charts:** each mover gets a full price chart — gridlines with price labels,
date ticks, point markers — built by the shared layout engine in
`src/lib/social/chart.ts` (same math drives the PNG and the animated video). The renderer is hand-built SVG
rasterized by `@resvg/resvg-js`. Each panel shows the card's art: real art is
downloaded and inlined when `Card.imageUrl` is set, otherwise the generated
FlipDeck card face (same policy as `CardArt.tsx`). The X client is
zero-dependency OAuth 1.0a
(`node:crypto` + `fetch`), verified against the signature test vector from
Twitter's docs.

### Four-week compilation walls

`npm run social:compile` renders **six** 1920×1080 stills to `social-out/` —
three **gainer** pages and three **drop** pages, a 5×3 grid of 15 cards each
(45 per direction), ranked by point-to-point move over the window (`--weeks N`,
default 4). Gainers use the `SOCIAL_MIN_PRICE` floor ($3); drops use a lower $1
floor because far fewer cards fall than rise in a bull month, so the wider net
is what fills three full drop pages (page 3 reaches down toward ~$1 cards).
Card names are word-wrapped and auto-shrunk (`wrapLines` in `compilation.ts`)
so the **full name always shows** — never truncated.

### Guaranteed card art

`hydrateArt` (`src/lib/social/art.ts`) resolves each card's image through a
fallback chain so a real image essentially always shows:

1. **Local store** — `public/brand/cardart/<productId>.<ext>`. Doubles as a
   manual override and a download cache.
2. **The card's own TCGplayer art** (trying `_400w`/`_200w`/`_in_1000x1000`
   size variants); each success is written to the local store, so later renders
   are fast, work offline, and never regress if the CDN later 403s.
3. **Same-champion base art** — a sibling card's art keyed by `championKey`
   (collapses both `"Champion - Epithet"` and `"Champion, Title"` naming forms),
   which covers the ~35 Organized-Play promos TCGplayer never scanned.
4. Otherwise a **named placeholder** (card name + gem), and the card is listed
   in the run's "no art found for:" report.

`resvg` decodes offline and can't read webp/avif or some progressive JPEGs, so
every candidate is probed with `artRenders` before use. To force any card
(e.g. a promo with no scan anywhere, like `Annie - Fiery` / productId `680296`),
drop `public/brand/cardart/680296.png` and it wins at step 1.

Setup:

1. In the [X developer portal](https://developer.x.com), create an app with
   **Read and Write** permission and generate the four OAuth 1.0a values.
2. Put them in `.env.local` (git-ignored — these are real secrets):
   `TWITTER_API_KEY`, `TWITTER_API_SECRET`, `TWITTER_ACCESS_TOKEN`,
   `TWITTER_ACCESS_TOKEN_SECRET`.
3. Sanity-check with `npm run social:preview` (writes the PNG to `social-out/`
   and prints the tweet without posting), then `npm run social:daily` to post.

Scheduling: one-shot mode is built for an external scheduler — e.g. Windows
Task Scheduler:

```powershell
schtasks /Create /TN "FlipDeck daily movers" /SC DAILY /ST 09:00 `
  /TR "cmd /c cd /d C:\path\to\flipdeck && npm run social:daily"
```

or cron: `0 9 * * * cd /path/to/flipdeck && npm run social:daily`. Where no
scheduler is available, `npm run social:loop` stays alive and posts daily at
`SOCIAL_POST_TIME` (same self-scheduling pattern as the worker). A state file
(`social-out/state.json`) makes reruns idempotent — one post per game per day
unless `--force`. Note the graphic reflects the freshest ingested prices, so
keep the worker (or a `worker:once` cron) running alongside it.

### Animated video post

`--video` swaps the static PNG for a 20-second 1080×1920 MP4 built with
[Remotion](https://remotion.dev) (`src/remotion/`): intro → one animated scene
per top-3 mover (card art springs in, the price counts up from yesterday's
value, the delta pill pops, the price chart draws on) → a recap outro listing
the **top 10 movers**. H.264 + yuv420p, kept under 15MB (typically ~2–5MB),
well inside X's video limits.

- `npm run social:video` — render only (writes `social-out/<game>-movers-<date>.mp4`)
- `npm run social:daily -- --video` — render and post (uses X's chunked video
  upload: v2 initialize/append/finalize with the legacy v1.1 flow as fallback)
- `npm run social:loop -- --video` — daily video posts
- `npm run video:studio` — Remotion Studio for live-editing the composition

First render downloads Remotion's headless Chrome (~150MB, one time). A full
render takes a few minutes of CPU.

---

## The concept package

The original planning artifacts remain in the repo:

| File | Purpose |
|---|---|
| [`BUILD_PROMPT.md`](BUILD_PROMPT.md) | The full build spec this app implements |
| [`PITCH_DECK.md`](PITCH_DECK.md) | 14-slide pitch with speaker notes |
| [`FEATURES.md`](FEATURES.md) | MVP / v1.1 / v2 feature backlog |
| [`TECH_NOTES.md`](TECH_NOTES.md) | Data sources, pipeline, **risks & compliance**, monetization |
| [`mockups/`](mockups/) | Five dark-theme HTML page mockups (the visual source of truth) |

**Read the Risks & compliance section of [`TECH_NOTES.md`](TECH_NOTES.md) before
wiring any automated buying — marketplace terms of service matter.**

## Not financial advice

Forecasts and proposals are informational only. FlipDeck keeps a human in the
loop on every trade by default.
