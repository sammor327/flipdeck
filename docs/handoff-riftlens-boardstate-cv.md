# Handoff: riftlens board-state CV — design notes & learnings

> Exported 2026-09-15 from the Rift Registry project for Sideways Studio / flipdeck.
> Source of truth going forward: `riftregistry/riftlens/DESIGN.md` (locked decisions,
> UI catalog, log grammar) — this doc is a portable snapshot + the transferable lessons.
> Backlog: riftregistry's Notion Feature Backlog, `rl-0` … `rl-5` track.

## What riftlens is

A computer-vision board-state reader for Riftbound digital-client gameplay. It watches
the browser window the game is played in, reads the board into a running JSON state +
append-only event journal, and feeds: vMix graphics (live data + instant card pop-ups),
a Rift Registry operator panel (board recreation, game timeline, replay scrubber), and
plain local files any tool can consume.

**Status at export:** design locked, project scaffolded at `riftregistry/riftlens/`
(README, DESIGN.md, requirements, 5 sample frames). Implementation not yet started;
first work item is rl-0 (static-frame parser), Status=Ready in the backlog.

## Architecture (condensed)

```
GAMEPLAY PC                                     CLOUD (Cloudflare)        ANYWHERE
┌────────────────────────────────┐             ┌──────────────────┐
│ riftlens (Python service)      │─POST state─►│ worker → KV       │──► operator panel
│  dxcam lossless window capture │  (Access    └──────────────────┘    (board view,
│  1–2 fps → zone crops          │   svc token)                         timeline, replay)
│  ├ counters: digit templates   │
│  ├ game log: OCR → event grammar│──LAN──► vMix: Data Source polls flat JSON rows
│  └ cards: pHash vs art library │          + SetText/SetImage pushed to :8088/api
│  state assembler (debounced)   │
│  FastAPI :8787 (/state /ws     │◄─loopback─ control panel in a browser ON this PC
│   /vmix/*.json /overlay/*)     │            (calibration, live preview)
│  board_state.json + events.jsonl│
└────────────────────────────────┘
```

## Transferable learnings

### Reading a digital game client with CV
- **A fixed-layout client turns "hard CV" into layout parsing.** Fonts, zones, and
  counters are deterministic; calibrate rectangles once, template-match digits, done.
  No ML training needed for v1 of anything shaped like this.
- **If the client renders a text event log, OCR that log — it IS the event stream.**
  Far more reliable than inferring plays from pixel diffs; it also timestamps events
  and names cards for you. Rule: *log is authoritative for events, pixels for state*.
- **Compression, not resolution, is the accuracy killer.** Lossless 1080p window
  capture (dxcam / DXGI duplication) beats any stream-hop feed. Never parse a feed
  that has been through an encoder if you can capture at the source instead.
- **Never upscale after capture.** Scaling adds zero information; ML upscalers invent
  detail, which actively poisons hash matching. More pixels must come from a bigger
  render (4K display or NVIDIA DSR — with DSR, DXGI capture sees the 4K desktop while
  the physical output stays 1080p; verify per box).
- **Never parse program-out.** The feed CV reads must be the clean input — your own
  overlays sitting on the zones you read will poison the loop.
- **Card identification = pHash on the art crop vs. a prebuilt index** of the known
  card-art library (riftregistry ships ~1,040 WebPs at `Working Files/data/cards/`).
  Keep top-3 candidates + confidence; let log events disambiguate low-confidence IDs.
- **Store calibration zones as normalized 0–1 coords** in per-layout profile files
  (player view / spectator view / broadcast-composited differ). Resolution or layout
  change = new profile, not new code.
- **Debounce state:** hold last confirmed state until N consecutive frames agree.
  Kills mid-animation misreads. 1–2 fps is plenty for a card game; CPU stays trivial.
- **Render uncertainty honestly downstream:** confidence per read, explicit card backs
  for hidden info, silhouette for "occupied but unidentified."

### Getting data INTO vMix (applies to any vMix-adjacent tool)
- vMix has two native inputs — use both, skip Excel entirely:
  1. **Data Sources (pull, ~1s poll):** wants **flat rows**, not nested JSON. Serve
     purpose-shaped endpoints (`/vmix/players.json`, one row per player) from the
     service. CSV fallback only via temp-file + atomic rename (never let a poller
     read a half-written file).
  2. **HTTP API (push, instant):** `http://vmix-box:8088/api` `SetText`/`SetImage` on
     GT title fields. `SetImage` + a local art library = card-spotlight graphics that
     feel like magic. Enable Web Controller LAN access in vMix settings.
- Rule of thumb: **ambient state via Data Source, event moments via API push.**
- vMix is a native app: no CORS/mixed-content constraints on LAN polling. Browsers
  are the constrained consumer (see below).

### App shape for solo ops tooling
- **Local Python service + browser-based control panel on localhost** beat both a
  packaged desktop app (Electron/Tauri = packaging pain for one user) and a hosted
  web app (video ingest + hot CV loop in the cloud = cost/latency for zero benefit).
- OBS/vMix browser sources can point at the same localhost server (`/overlay/*`) —
  overlays come nearly free once the service exists.
- Data crossing the network should be the ~2 KB JSON, never the video.

### Web platform gotchas (cost a design iteration — remember these)
- An HTTPS page **may** fetch `http://127.0.0.1` (loopback is exempt from
  mixed-content blocking) if the local server answers CORS **plus** Chrome's Private
  Network Access preflight (`Access-Control-Allow-Private-Network: true`).
- The exemption does **not** extend to LAN IPs: `https://site → http://192.168.x.x`
  is blocked. So a cloud-served control panel gets full local control only in a
  browser on the same machine as the service; other machines need a cloud relay view.

### Cloudflare specifics
- **KV is eventually consistent (~60 s cross-POP).** Fine for 10–30 s monitoring
  snapshots; wrong for ~1 s live state. True real-time on the web = Durable Object +
  WebSocket relay — a deliberate, separate feature, not a default.
- Machine-to-cloud pushes: CF Access **service tokens** (riftregistry's cron
  auto-pull worker is the working reference implementation).

### Process learnings
- **A DESIGN.md decision ledger** (decision / choice / why table) written at the end
  of the design conversation prevents re-litigating settled calls in later sessions.
  Update it when a decision changes; never let it drift.
- **Sample frames are test fixtures.** A small (<10) committed set of real screenshots
  covering layout variants is what makes phase gates measurable ("all counters on all
  5 frames parse correctly").
- **Monorepo when assets overlap.** riftlens went inside riftregistry (not its own
  repo) because the art library, card IDs, and the eventual SPA feature all live
  there — a solo dev doesn't need a cross-repo schema contract. Guardrails: own
  top-level dir, own venv, verified the build pipeline is an allowlist that can't
  sweep it in.
- **Track labels in a shared backlog:** the `rl-N` label lives in the entry *title*
  (the numeric `Feature #` property can't hold it); gates and scope go in Notes so
  the backlog entry is self-describing.

## What flipdeck could plug into

- **Live board data without building a reader:** once rl-2 ships, the service exposes
  `GET /state`, a WebSocket push, and `events.jsonl` — a Remotion comp or overlay
  could consume game state/events directly (schema: `riftlens/DESIGN.md`, v0 draft).
- **The card-art pHash index** (rl-1 artifact) is reusable for any "which card is
  this?" problem — thumbnails, VOD tooling, clip taggers.
- **The vMix integration patterns** above apply verbatim to any flipdeck feature that
  wants data on a broadcast.
- **The event journal + replay-keyframe model** maps cleanly onto VOD sync: events
  carry the in-client game clock, so aligning journal → video timestamps is one
  offset per game.

## Pointers

- Design source of truth: `riftregistry/riftlens/DESIGN.md`
- Scaffold: `riftregistry/riftlens/` (README, requirements.txt, samples/, 5 frames)
- Card art library: `riftregistry/Working Files/data/cards/{full,thumb}` (local,
  gitignored; masters in Drive/R2 bucket `art`)
- Backlog entries (Notion Feature Backlog): rl-0 static-frame parser (Ready) · rl-1
  card ID · rl-2 live service · rl-3 vMix · rl-4 registry panel · rl-5 DO relay
- Feature Backlog: https://www.notion.so/ae74d711c71a4dab8ec94dd8828260f6
