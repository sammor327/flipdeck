// Build and render the player-profile Instagram carousel.
//
//   npm run players:build                        # props + vendor headshots and legend portraits
//   npm run players:render                       # every roster slide, out/players/<slug>.png
//   npm run players:render -- --only=tss-noveggies
//   npm run players:transparent                  # alpha PNGs for compositing
//
// Data comes from Rift Registry's per-event exports (local sibling checkout
// first, riftregistry.com second) reduced with the site's own career rules;
// see src/lib/players/registry.ts for the rules and why they are what they are.
//
// Headshots: public/players/headshots/<playerId>.png is a drop-in override.
// The build only writes it when it is missing, so a photo placed there by hand
// (for a player the Registry has no portrait of) survives every rebuild.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "fs";
import path from "path";
import { buildProfile } from "../../src/lib/players/build";
import { loadRegistry, type RegistryData } from "../../src/lib/players/registry";
import { ROSTER } from "../../src/lib/players/roster";
import type { PlayerProfile } from "../../src/lib/players/shape";
import { withBundle } from "./bundle";

const HEADSHOT_DIR = path.join(process.cwd(), "public", "players", "headshots");
const LEGEND_DIR = path.join(process.cwd(), "public", "players", "legends");
const OUT_DIR = path.join(process.cwd(), "out", "players");
const ALPHA_DIR = path.join(process.cwd(), "out", "players-transparent");
const GENERATED = path.join(process.cwd(), "src", "remotion", "players", "players.generated.ts");

async function vendor(data: RegistryData, profiles: PlayerProfile[]): Promise<string[]> {
  mkdirSync(HEADSHOT_DIR, { recursive: true });
  mkdirSync(LEGEND_DIR, { recursive: true });
  const notes: string[] = [];

  const silhouette = path.join(HEADSHOT_DIR, "_default.png");
  if (!existsSync(silhouette)) {
    const buf = await data.resolve("headshots/default-tall.png");
    if (buf) writeFileSync(silhouette, buf);
    else notes.push("silhouette headshots/default-tall.png not found");
  }

  for (const p of profiles) {
    if (!p.headshot) {
      notes.push(`${p.slug}: no Registry headshot, rendering the silhouette (drop a 700x1080 PNG at public/players/headshots/${p.playerIds[0]}.png)`);
      continue;
    }
    const dest = path.join(HEADSHOT_DIR, p.headshot);
    if (existsSync(dest)) continue;
    const id = Number(p.headshot.replace(/\.png$/, ""));
    const player = data.players.get(id);
    const file = player ? path.basename(new URL(player.headshotTall).pathname) : null;
    const buf = file ? await data.resolve(`headshots/tall/${file}`) : null;
    if (buf) {
      writeFileSync(dest, buf);
      continue;
    }
    // The site serves the same file from the photo host.
    if (player) {
      try {
        const res = await fetch(player.headshotTall, { signal: AbortSignal.timeout(30000) });
        if (res.ok) {
          writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
          continue;
        }
      } catch {
        // fall through to the note
      }
    }
    notes.push(`${p.slug}: headshot ${file ?? "?"} could not be vendored`);
    p.headshot = null;
  }

  // Every legend portrait a card shows: the one played at each event (inside
  // the timeline dot) and the Best Of crowns.
  const vendored = new Map<string, boolean>();
  const fetchArt = async (file: string): Promise<boolean> => {
    const known = vendored.get(file);
    if (known !== undefined) return known;
    const dest = path.join(LEGEND_DIR, file);
    let ok = existsSync(dest);
    if (!ok) {
      const buf = await data.resolve(`legends/${file}`);
      if (buf) {
        writeFileSync(dest, buf);
        ok = true;
      }
    }
    vendored.set(file, ok);
    return ok;
  };
  for (const p of profiles) {
    for (const r of p.results) {
      if (r.art && !(await fetchArt(r.art))) {
        notes.push(`${p.slug}: legend portrait ${r.art} could not be vendored`);
        r.art = null;
      }
    }
    for (const b of p.bestOf) {
      if (b.art && !(await fetchArt(b.art))) {
        notes.push(`${p.slug}: legend portrait ${b.art} could not be vendored`);
        b.art = null;
      }
    }
  }
  return notes;
}

function report(p: PlayerProfile) {
  const head = `${p.team ? `${p.team} ` : ""}${p.name}`.padEnd(16);
  console.log(
    `\n${head} ids=${p.playerIds.join("+")}  ${p.wins}-${p.losses}-${p.ties}  MW ${(p.matchWinPct * 100).toFixed(1)}%` +
      `  events ${p.events}  day2 ${p.day2s}  top8 ${p.top8s}  wins ${p.titles}  best ${p.bestFinish ?? "-"}` +
      `  headshot ${p.headshot ?? "NONE"}`
  );
  for (const r of p.results) {
    console.log(
      `   ${(r.date ?? "").padEnd(10)} ${r.eventName.padEnd(18)} ${String(r.rank ?? "-").padStart(5)}  ${r.record.padEnd(8)}` +
        ` ${(r.champion ?? "-").padEnd(10)} ${r.day2 ? "D2 " : "   "}${r.bestOf ? "BEST" : ""}`
    );
  }
  if (p.bestOf.length) {
    console.log(`   best of: ${p.bestOf.map((b) => `${b.champion} ×${b.count}${b.art ? "" : " (no art)"}`).join(", ")}`);
  }
}

async function build(only: Set<string> | null): Promise<PlayerProfile[]> {
  const roster = ROSTER.filter((e) => !only || only.has(e.slug));
  if (roster.length === 0) throw new Error(`no roster entry matches --only=${[...(only ?? [])].join(",")}`);

  console.log("loading Rift Registry exports…");
  const data = await loadRegistry();
  const counted = [...data.events.values()].filter((e) => e.tierRank >= 3 && (e.status ?? "") === "Completed");
  console.log(`  ${data.events.size} events (${counted.length} completed at RQ tier or above), ${data.rows.length} rows, ${data.players.size} players`);

  const profiles = roster.map((entry) => buildProfile(entry, data));
  const notes = await vendor(data, profiles);
  for (const p of profiles) report(p);
  if (notes.length) console.log(`\nNOTES:\n  ${notes.join("\n  ")}`);

  writeFileSync(
    GENERATED,
    `// GENERATED by scripts/players/profile.ts — do not edit. Run npm run players:build.\n` +
      `// Roster: src/lib/players/roster.ts. Rules: src/lib/players/registry.ts.\n` +
      `import type { PlayerProfile } from "../../lib/players/shape";\n\n` +
      `export const PROFILES: PlayerProfile[] = ${JSON.stringify(profiles, null, 2)};\n\n` +
      `export const PROFILES_BY_SLUG: Record<string, PlayerProfile> = Object.fromEntries(\n` +
      `  PROFILES.map((p) => [p.slug, p])\n);\n`
  );
  console.log(`\nwrote ${path.relative(process.cwd(), GENERATED)}`);
  return profiles;
}

async function render(profiles: PlayerProfile[], transparent: boolean) {
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  await withBundle({ dirs: ["brand", "players"] }, async (serveUrl) => {
  const dir = transparent ? ALPHA_DIR : OUT_DIR;
  mkdirSync(dir, { recursive: true });
  // Clear only the PNGs this script owns, never a directory: output folders
  // are shared space (see the First 40 skill for the incident).
  const own = new Set(profiles.map((p) => `${p.slug}.png`));
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && own.has(entry.name)) rmSync(path.join(dir, entry.name), { force: true });
  }

  for (const p of profiles) {
    const inputProps = { slug: p.slug, background: !transparent };
    // Per-slide selectComposition: renderStill draws the props resolved at
    // selection time, so one shared selection renders every slide alike.
    const composition = await selectComposition({ serveUrl, id: "PlayerCard", inputProps });
    const file = path.join(dir, `${p.slug}.png`);
    await renderStill({ composition, serveUrl, inputProps, imageFormat: "png", frame: 0, output: file });
    console.log(`  ${path.relative(process.cwd(), file)}`);
  }
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const onlyArg = argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").map((s) => s.trim())) : null;
  const profiles = await build(only);
  if (argv.includes("--render")) await render(profiles, argv.includes("--transparent"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
