// Deletes what Remotion leaves behind in %TEMP%.
//
// Every bundle() copies public/ (13 GB by Oct 2026) into a
// remotion-webpack-bundle-* folder, renders leave react-motion-render* frame
// folders and remotion-v4.*-assets* downloads, and a killed render strands its
// headless Chrome profile. Nothing removes any of it: 35 bundles took ~400 GB
// and filled C: on 2026-10-15.
//
//   node scripts/remotion-cleanup.js                   end of a skill's renders: everything idle 10+ min
//                                                      (only 24h+ items while any render is still running)
//   node scripts/remotion-cleanup.js --older-than=24h  the hourly sweep (Task Scheduler "FlipDeck Remotion Temp Sweep")
//   --dry-run lists what would go without deleting it.
//
// Only touches top-level %TEMP% entries with the prefixes below, never the repo.
// Each run appends one line to %LOCALAPPDATA%\flipdeck\remotion-cleanup.log.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// First match wins. A Chrome profile can belong to another live headless
// browser (Sideways Studio's PNG export, HyperFrames), so those always wait a day.
const KINDS = [
  { prefix: "remotion-webpack-bundle-", label: "bundles (copies of public/)" },
  { prefix: "react-motion-render", label: "render frame folders" },
  { prefix: "flipdeck-players-", label: "player/legend slim bundles" },
  { prefix: "puppeteer_dev_chrome_profile-", label: "headless Chrome profiles", minAge: DAY },
  { prefix: "remotion-", label: "asset downloads, audio mixing, stitching" },
];

function parseAge(text) {
  const m = /^(\d+(?:\.\d+)?)(m|h|d)$/.exec(text);
  if (!m) throw new Error(`--older-than takes e.g. 30m, 24h or 2d, not "${text}"`);
  return Number(m[1]) * { m: MIN, h: HOUR, d: DAY }[m[2]];
}

// Remotion's compositor or its headless Chrome alive means some render may
// still be reading its bundle and frame folders.
function renderRunning() {
  try {
    const out = execFileSync("tasklist", ["/FO", "CSV", "/NH"], { encoding: "utf8" });
    return /"(remotion|chrome-headless-shell)\.exe"/i.test(out);
  } catch {
    return false;
  }
}

// A folder's own mtime moves when entries are added to it, not when a file deep
// inside changes, so take the newest of the folder and its direct children.
function lastTouched(full, stat) {
  let newest = stat.mtimeMs;
  if (!stat.isDirectory()) return newest;
  try {
    for (const name of fs.readdirSync(full)) {
      try {
        newest = Math.max(newest, fs.statSync(path.join(full, name)).mtimeMs);
      } catch {}
    }
  } catch {}
  return newest;
}

function sizeOf(full) {
  let total = 0;
  const walk = (p) => {
    let entries;
    try {
      entries = fs.readdirSync(p, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const child = path.join(p, e.name);
      if (e.isDirectory()) walk(child);
      else {
        try {
          total += fs.statSync(child).size;
        } catch {}
      }
    }
  };
  try {
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full);
    else total = stat.size;
  } catch {}
  return total;
}

function gb(bytes) {
  return bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(0)} MB`;
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const olderArg = args.find((a) => a.startsWith("--older-than="));
const sweep = Boolean(olderArg);
const busy = !sweep && renderRunning();
const baseAge = sweep ? parseAge(olderArg.split("=")[1]) : busy ? DAY : 10 * MIN;

const tmp = os.tmpdir();
const now = Date.now();
const groups = new Map();
let removed = 0, freed = 0, kept = 0, locked = 0;

for (const name of fs.readdirSync(tmp)) {
  const kind = KINDS.find((k) => name.startsWith(k.prefix));
  if (!kind) continue;
  const full = path.join(tmp, name);
  let stat;
  try {
    stat = fs.lstatSync(full);
  } catch {
    continue;
  }
  if (now - lastTouched(full, stat) < Math.max(baseAge, kind.minAge ?? 0)) {
    kept++;
    continue;
  }
  const size = sizeOf(full);
  if (!dryRun) {
    try {
      fs.rmSync(full, { recursive: true, force: true, maxRetries: 2, retryDelay: 200 });
    } catch {
      locked++;
      continue;
    }
    if (fs.existsSync(full)) {
      locked++;
      continue;
    }
  }
  removed++;
  freed += size;
  const g = groups.get(kind.label) ?? { count: 0, bytes: 0 };
  g.count++;
  g.bytes += size;
  groups.set(kind.label, g);
}

const mode = sweep ? `sweep, older than ${olderArg.split("=")[1]}` : busy ? "after run, a render is still running so only 24h+ items" : "after run";
console.log(`${dryRun ? "[dry run] would remove" : "removed"} ${removed} item(s), ${gb(freed)} from ${tmp} (${mode})`);
for (const [label, g] of groups) console.log(`  ${String(g.count).padStart(4)}  ${gb(g.bytes).padStart(8)}  ${label}`);
if (kept) console.log(`  kept ${kept} newer item(s)`);
if (locked) console.log(`  ${locked} item(s) in use, left for the next run`);

if (!dryRun) {
  try {
    const dir = path.join(process.env.LOCALAPPDATA ?? os.homedir(), "flipdeck");
    fs.mkdirSync(dir, { recursive: true });
    const log = path.join(dir, "remotion-cleanup.log");
    if (fs.existsSync(log) && fs.statSync(log).size > 512 * 1024) fs.renameSync(log, `${log}.old`);
    fs.appendFileSync(log, `${new Date().toISOString()}  ${mode}: removed ${removed} (${gb(freed)}), kept ${kept}, in use ${locked}\n`);
  } catch {}
}
