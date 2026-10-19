# TES Tools — running the friends platform

The platform is the existing FlipDeck/TES app with a friends-facing surface at `/tools`:
decklist plates, price lookup + social graphics, YouTube packaging prep, Riftbound space
audits, and long-form → shorts. Everything runs **on this PC**; Cloudflare provides the
front door (Tunnel + Access on your domain) and the file store (R2) so friend uploads and
downloads never touch this machine's disk or upstream bandwidth.

```
friend's browser ── https://tools.<domain> ── Cloudflare Access (email allowlist)
        │                                          │
        │  video uploads / downloads               ▼
        └────────────► R2 bucket ◄──── Cloudflare Tunnel ──► this PC, next start :3000
                                                              ├─ job loop (in-process)
                                                              ├─ Remotion + headless Chrome
                                                              ├─ ffmpeg + whisper (.whisper/)
                                                              └─ claude -p (AI steps)
```

Jobs queue in the SQLite DB (`ToolJob` table) and run one at a time. AI steps spawn
`claude -p` headless on this machine, so they use your existing Claude Code login/plan.

---

## One-time setup (~15 minutes, needs your Cloudflare dashboard)

### 1. Tunnel

```bash
winget install Cloudflare.cloudflared
cloudflared tunnel login
cloudflared tunnel create tes-tools
cloudflared tunnel route dns tes-tools tools.<YOURDOMAIN>
```

Create `C:\Users\sammo\.cloudflared\config.yml` (the create step prints the tunnel id):

```yaml
tunnel: <TUNNEL_ID>
credentials-file: C:\Users\sammo\.cloudflared\<TUNNEL_ID>.json
ingress:
  - hostname: tools.<YOURDOMAIN>
    service: http://localhost:3000
  - service: http_status:404
```

Install it as a Windows service so it survives reboots:

```bash
cloudflared service install
```

### 2. Access (the gate)

Zero Trust dashboard → **Access → Applications → Add an application → Self-hosted**:

- Application domain: `tools.<YOURDOMAIN>`
- Policy "Crew": Action **Allow**, Include → **Emails** → your email + each friend's email
- Login methods: One-time PIN is zero-setup (friends get a code by email); add Google if you like
- Session duration: 1 week is comfortable

Nothing reaches the app without passing this, and the app reads the visitor's email from
the `Cf-Access-Authenticated-User-Email` header for job attribution.

> The OBS decklist page (`/tools/decklist/render`) can't log in through Access — keep using
> it from `http://localhost:3000` in OBS exactly as before. Local use is unaffected by any
> of this.

### 3. R2 (the file store)

1. Dashboard → **R2 → Create bucket** → name `tes-tools`.
2. **R2 → Manage API tokens → Create API token** → permission **Object Read & Write**,
   scoped to the `tes-tools` bucket. Save the Access Key ID + Secret.
3. On the bucket → **Settings → CORS policy** (browsers PUT upload parts directly to R2):

```json
[
  {
    "AllowedOrigins": ["https://tools.<YOURDOMAIN>", "http://localhost:3000"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

`ExposeHeaders: ["ETag"]` is load-bearing — multipart uploads fail without it.

### 4. `.env.local`

```ini
STORAGE_MODE="r2"
R2_ACCOUNT_ID="<your account id, from the R2 overview page>"
R2_ACCESS_KEY_ID="<token key>"
R2_SECRET_ACCESS_KEY="<token secret>"
R2_BUCKET="tes-tools"

# Scratch space for job processing (a shorts job can need 2-3x the video's size).
# C: is nearly full — point this at a drive with room, e.g. D:\tes-jobs
JOBS_SCRATCH_DIR="D:\\tes-jobs"
```

Until R2 is configured the platform still works in `STORAGE_MODE="local"` (files under
`work/store` — fine for testing, not for friend-sized videos on this disk).

---

## Running it

```bash
npm run build
npm run start
```

Then kick the job loop (it also starts when anyone opens `/tools`):

```bash
curl http://localhost:3000/api/health
```

For unattended operation, add two Task Scheduler entries (Run whether user is logged on
or not, restart on failure):

| Task | Trigger | Action |
|---|---|---|
| TES Tools server | At log on | `cmd /c cd /d C:\Users\sammo\source\repos\sammor327\flipdeck && npm run start` |
| Riftbound price sync | Daily 09:00 | `cmd /c cd /d C:\Users\sammo\source\repos\sammor327\flipdeck && npm run riftbound:sync` |

And in **Power & sleep settings**: set "When plugged in, put my device to sleep" to
**Never** — a sleeping PC is a down platform.

Notes:

- **Dev vs prod**: `npm run dev` works too (that's what you use at the desk); `next start`
  is just faster and stabler for the always-on service. Only one server at a time owns
  port 3000.
- **Prices freshness** comes from `riftbound:sync` (catalog + daily archive backfill) and
  the optional `npm run worker` loop for intraday ticks. The daily scheduled sync is
  enough for the friends tools.
- **AI jobs** (`packaging`, `audit`, and the shorts segment-picking step) spawn
  `claude -p` in this repo, so the TES skills in `.claude/skills` apply. Requirements:
  the `claude` CLI on PATH and logged in. Each run consumes your plan's usage; an audit
  can research for 15-30 minutes.
- **Whisper/ffmpeg** are already installed (`.whisper/` + node_modules binaries). A fresh
  machine would run `npx tsx scripts/shorts/setup-whisper.ts` first (and again with
  `WHISPER_MODEL=small.en`).

## Cost

- Tunnel + Access (≤50 users): free.
- R2: ~$0.015/GB-month stored, no egress fees. A few friend videos ≈ pennies; delete old
  `uploads/` and `jobs/` prefixes now and then.
- Claude usage: whatever your plan already covers.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Job sits in `queued` forever | `curl http://localhost:3000/api/health` (starts the loop); check the server console for `[jobs]` lines |
| Upload fails with an ETag error | The bucket CORS policy is missing `ExposeHeaders: ["ETag"]` |
| "no cards with a weekly move" on the board/video | Run `npm run riftbound:sync -- --days 16` |
| AI job fails with "failed to spawn claude" | `claude` CLI not on PATH for the account running the server |
| AI job fails with "OAuth session expired and could not be refreshed" | The CLI's login lapsed — open a terminal, run `claude`, complete the login, done (jobs use the same stored credentials) |
| Shorts job fails mid-render | Check free space on `JOBS_SCRATCH_DIR`'s drive |
| A job died with the server | It re-queues itself on the next boot (`requeued after restart`) and re-runs from scratch |

## Security posture

- The public hostname is only reachable through Access; the app trusts the Access email
  header. Do not port-forward 3000 on the router or bind it to the LAN.
- Friends' jobs run real compute here and real Claude usage; the allowlist IS the budget
  control. Access → per-app logs show who did what.
- Hardening idea for later: verify the `Cf-Access-Jwt-Assertion` header inside the app
  (issuer + audience) so even a misconfigured tunnel can't spoof identity.
