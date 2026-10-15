// Build and render a legend's Best Of race card and its decklist carousel.
//
//   npm run legendcard:build                                  # props + vendor headshots, portraits, card art
//   npm run legendcard:render                                 # every configured legend
//   npm run legendcard:render -- --only=master-yi-wuju-bladesman
//   npm run legendcard:video -- --only=master-yi-wuju-bladesman     # the animated evolution, evolution.mp4
//   npm run legendcard:build -- --only=<slug> --frames=40,300,1200  # stills of the animation, for checking
//
// Output: out/legends/<slug>/00-card.png (the race card) and
// out/legends/<slug>/NN-<event>.png, one slide per race winner's decklist.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "fs";
import path from "path";
import { loadCatalog } from "../../src/lib/decks/catalog";
import { imageSize } from "../../src/lib/decks/imagesize";
import { buildLegendCard, type ArtWants } from "../../src/lib/players/legend";
import { LEGEND_CARDS } from "../../src/lib/players/legend-roster";
import type { LegendCardData } from "../../src/lib/players/legend-shape";
import { loadRegistry, type RegistryData } from "../../src/lib/players/registry";
import { withBundle, type BundleAssets } from "./bundle";

/** What the legend compositions read: card scans, headshots, plates, and each card's one hero file. */
function assetsFor(cards: LegendCardData[]): BundleAssets {
  return { dirs: ["brand", "players", "deck-cards"], files: cards.map((c) => `legends/${c.hero.file}`) };
}

const ART_DIR = path.join(process.cwd(), "public", "deck-cards");
const HEADSHOT_DIR = path.join(process.cwd(), "public", "players", "headshots");
const LEGEND_DIR = path.join(process.cwd(), "public", "players", "legends");
const OUT_DIR = path.join(process.cwd(), "out", "legends");
const GENERATED = path.join(process.cwd(), "src", "remotion", "players", "legends.generated.ts");

async function vendorCardArt(wants: ArtWants): Promise<string[]> {
  mkdirSync(ART_DIR, { recursive: true });
  const missing: string[] = [];
  let fetched = 0;
  for (const [file, url] of wants) {
    const dest = path.join(ART_DIR, file);
    if (existsSync(dest)) continue;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024) throw new Error(`${buf.length} bytes`);
      writeFileSync(dest, buf);
      fetched += 1;
    } catch (err) {
      missing.push(`${file} — ${(err as Error).message}`);
    }
  }
  console.log(`card art: ${wants.size} wanted, ${fetched} fetched${missing.length ? `, ${missing.length} missing` : ""}`);
  return missing;
}

async function vendorPeople(data: RegistryData, cards: LegendCardData[]): Promise<string[]> {
  mkdirSync(path.join(HEADSHOT_DIR, "square"), { recursive: true });
  mkdirSync(LEGEND_DIR, { recursive: true });
  const notes: string[] = [];

  const silhouette = path.join(HEADSHOT_DIR, "_default-square.png");
  if (!existsSync(silhouette)) {
    const buf = await data.resolve("headshots/default-square.png");
    if (buf) writeFileSync(silhouette, buf);
    else notes.push("silhouette headshots/default-square.png not found");
  }
  const silhouetteTall = path.join(HEADSHOT_DIR, "_default.png");
  if (!existsSync(silhouetteTall)) {
    const buf = await data.resolve("headshots/default-tall.png");
    if (buf) writeFileSync(silhouetteTall, buf);
  }

  // The winners' full cut-outs, for the tall deck slides.
  for (const c of cards) {
    for (const d of c.decks) {
      if (!d.headshotTall) continue;
      const dest = path.join(HEADSHOT_DIR, d.headshotTall);
      if (existsSync(dest)) continue;
      const player = data.players.get(d.playerId);
      const file = player ? path.basename(new URL(player.headshotTall).pathname) : null;
      const buf = file ? await data.resolve(`headshots/tall/${file}`) : null;
      if (buf) writeFileSync(dest, buf);
      else {
        notes.push(`tall headshot for ${d.playerId} (${d.tag}) could not be vendored`);
        d.headshotTall = null;
      }
    }
  }

  const wanted = new Map<number, string>();
  for (const c of cards) {
    for (const r of [...c.race, ...c.decks]) if (r.headshot) wanted.set(r.playerId, r.headshot);
  }
  for (const [id, rel] of wanted) {
    const dest = path.join(HEADSHOT_DIR, rel);
    if (existsSync(dest)) continue;
    const player = data.players.get(id);
    const file = player ? path.basename(new URL(player.headshotSquare).pathname) : null;
    const buf = file ? await data.resolve(`headshots/square/${file}`) : null;
    if (buf) writeFileSync(dest, buf);
    else {
      notes.push(`square headshot for ${id} (${player?.gamertag ?? "?"}) could not be vendored`);
      for (const c of cards) for (const r of [...c.race, ...c.decks]) if (r.playerId === id) r.headshot = null;
    }
  }

  // The legend's own portrait and every opponent's along the Swiss runs.
  const portraits = new Set<string>();
  for (const c of cards) {
    if (c.portrait) portraits.add(c.portrait);
    for (const d of c.decks) for (const r of d.run) if (r.opponent?.art) portraits.add(r.opponent.art);
  }
  const failed = new Set<string>();
  for (const file of portraits) {
    const dest = path.join(LEGEND_DIR, file);
    if (existsSync(dest)) continue;
    const buf = await data.resolve(`legends/${file}`);
    if (buf) writeFileSync(dest, buf);
    else failed.add(file);
  }
  for (const file of failed) notes.push(`legend portrait ${file} could not be vendored`);
  for (const c of cards) {
    if (c.portrait && failed.has(c.portrait)) c.portrait = null;
    for (const d of c.decks) for (const r of d.run) if (r.opponent?.art && failed.has(r.opponent.art)) r.opponent.art = null;
  }
  return notes;
}

function report(c: LegendCardData) {
  console.log(
    `\n${c.legend}: ${c.wins}-${c.losses}-${c.ties}  MW ${(c.matchWinPct * 100).toFixed(1)}%  pilots ${c.pilots}` +
      `  events ${c.events}  day2 ${c.day2s}  top8 ${c.top8s}  wins ${c.titles}  hero ${JSON.stringify(c.hero)}`
  );
  for (const r of c.race) {
    const deck = c.decks.find((d) => d.event === r.event);
    console.log(
      `   ${(r.date ?? "").padEnd(10)} ${r.eventName.padEnd(16)} ${String(r.rank).padStart(4)}  ${r.record.padEnd(8)}` +
        ` ${r.tag.padEnd(22)} ${r.headshot ? "photo" : "NO PHOTO"}  ${r.won ? "WON " : "    "}` +
        ` fielded ${String(r.fielded).padStart(3)}  deck ${deck ? `${deck.main.length} main, ${deck.main.filter((x) => !x.art).length} no-art` : "NONE"}` +
        `  run ${deck ? deck.run.map((x) => x.result[0].toUpperCase()).join("") : "-"}`
    );
  }
}

async function build(only: Set<string> | null): Promise<LegendCardData[]> {
  const configs = LEGEND_CARDS.filter((c) => !only || only.has(c.slug));
  if (configs.length === 0) throw new Error(`no legend card matches --only=${[...(only ?? [])].join(",")}`);

  console.log("loading Rift Registry exports…");
  const data = await loadRegistry();
  console.log("loading card catalog (Rift Registry + tcgcsv)…");
  const catalog = await loadCatalog();

  const wants: ArtWants = new Map();
  const cards: LegendCardData[] = [];
  for (const cfg of configs) cards.push(await buildLegendCard(cfg, data, catalog, wants));

  const notes = await vendorPeople(data, cards);
  const missing = await vendorCardArt(wants);
  // Battlefields come portrait from the Registry and landscape from TCGplayer;
  // measure the vendored file so the slide knows which to turn.
  for (const c of cards) {
    for (const d of c.decks) {
      for (const b of d.battlefields) {
        if (!b.art) continue;
        const size = imageSize(path.join(ART_DIR, b.art));
        if (size) b.landscape = size.width > size.height;
        else b.art = null;
      }
      for (const card of [...d.main, ...d.sideboard, ...(d.champion ? [d.champion] : [])]) {
        if (card.art && !existsSync(path.join(ART_DIR, card.art))) card.art = null;
      }
    }
  }
  for (const c of cards) report(c);
  if (notes.length || missing.length) console.log(`\nNOTES:\n  ${[...notes, ...missing].join("\n  ")}`);

  writeFileSync(
    GENERATED,
    `// GENERATED by scripts/players/legend.ts — do not edit. Run npm run legendcard:build.\n` +
      `// Legends: src/lib/players/legend-roster.ts. Rules: src/lib/players/legend.ts.\n` +
      `import type { LegendCardData } from "../../lib/players/legend-shape";\n\n` +
      `export const LEGEND_CARDS: LegendCardData[] = ${JSON.stringify(cards, null, 2)};\n\n` +
      `export const LEGEND_CARDS_BY_SLUG: Record<string, LegendCardData> = Object.fromEntries(\n` +
      `  LEGEND_CARDS.map((l) => [l.slug, l])\n);\n`
  );
  console.log(`\nwrote ${path.relative(process.cwd(), GENERATED)}`);
  return cards;
}

async function render(cards: LegendCardData[], transparent: boolean, cardOnly: boolean) {
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  await withBundle(assetsFor(cards), async (serveUrl) => {
  for (const c of cards) {
    const dir = path.join(OUT_DIR, transparent ? `${c.slug}-transparent` : c.slug);
    mkdirSync(dir, { recursive: true });
    // Only the PNGs this script owns; output folders are shared space.
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile() && /^\d\d-.*\.png$/.test(entry.name)) rmSync(path.join(dir, entry.name), { force: true });
    }
    const background = !transparent;
    let props: Record<string, unknown> = { slug: c.slug, background };
    let composition = await selectComposition({ serveUrl, id: "LegendCard", inputProps: props });
    let file = path.join(dir, "00-card.png");
    await renderStill({ composition, serveUrl, inputProps: props, imageFormat: "png", frame: 0, output: file });
    console.log(`  ${path.relative(process.cwd(), file)}`);
    props = { slug: c.slug, background, tall: true };
    composition = await selectComposition({ serveUrl, id: "LegendCardTall", inputProps: props });
    file = path.join(dir, "00-card-tall.png");
    await renderStill({ composition, serveUrl, inputProps: props, imageFormat: "png", frame: 0, output: file });
    console.log(`  ${path.relative(process.cwd(), file)}`);
    if (cardOnly) continue;
    for (const [i, d] of c.decks.entries()) {
      props = { slug: c.slug, event: d.event, background };
      composition = await selectComposition({ serveUrl, id: "LegendDeck", inputProps: props });
      file = path.join(dir, `${String(i + 1).padStart(2, "0")}-${d.event.toLowerCase()}.png`);
      await renderStill({ composition, serveUrl, inputProps: props, imageFormat: "png", frame: 0, output: file });
      console.log(`  ${path.relative(process.cwd(), file)}`);
    }
  }
  });
}

async function renderVideo(cards: LegendCardData[]) {
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  await withBundle(assetsFor(cards), async (serveUrl) => {
  for (const c of cards) {
    const dir = path.join(OUT_DIR, c.slug);
    mkdirSync(dir, { recursive: true });
    const inputProps = { slug: c.slug };
    const composition = await selectComposition({ serveUrl, id: "LegendEvolution", inputProps });
    const out = path.join(dir, "evolution.mp4");
    console.log(`  ${c.slug}: ${composition.durationInFrames} frames at ${composition.fps} fps`);
    await renderMedia({
      composition,
      serveUrl,
      inputProps,
      codec: "h264",
      crf: 18,
      pixelFormat: "yuv420p",
      imageFormat: "jpeg",
      // Six tabs, not eight, and a two-minute delayRender budget: at eight a
      // tab stalled loading a brand font past Remotion's 28 s default and the
      // render died at 60% (2026-10-12).
      concurrency: 6,
      timeoutInMilliseconds: 120000,
      outputLocation: out,
      onProgress: ({ progress }) => {
        if (Math.round(progress * 100) % 20 === 0) process.stdout.write(`\r  ${Math.round(progress * 100)}%`);
      },
    });
    console.log(`\n  ${path.relative(process.cwd(), out)}`);
  }
  });
}

async function renderFrames(cards: LegendCardData[], frames: number[]) {
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  await withBundle(assetsFor(cards), async (serveUrl) => {
  for (const c of cards) {
    const dir = path.join(OUT_DIR, c.slug);
    mkdirSync(dir, { recursive: true });
    const inputProps = { slug: c.slug };
    const composition = await selectComposition({ serveUrl, id: "LegendEvolution", inputProps });
    for (const frame of frames) {
      const file = path.join(dir, `evo-${String(frame).padStart(4, "0")}.png`);
      await renderStill({ composition, serveUrl, inputProps, imageFormat: "png", frame, output: file });
      console.log(`  ${path.relative(process.cwd(), file)}`);
    }
  }
  });
}

/** JPEG stills of the tall deck-slide layouts, one per variant per chosen event, for choosing a composition. */
async function renderSamples(cards: LegendCardData[], events: string[]) {
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const { TALL_VARIANTS } = await import("../../src/lib/players/legend-shape");
  await withBundle(assetsFor(cards), async (serveUrl) => {
    for (const c of cards) {
      const dir = path.join(OUT_DIR, c.slug, "samples");
      mkdirSync(dir, { recursive: true });
      for (const d of c.decks) {
        if (events.length && !events.some((e) => d.event.toLowerCase().includes(e.toLowerCase()))) continue;
        for (const variant of TALL_VARIANTS) {
          const inputProps = { slug: c.slug, event: d.event, variant };
          const composition = await selectComposition({ serveUrl, id: "LegendDeckTall", inputProps });
          const file = path.join(dir, `${variant}-${d.event.toLowerCase()}.jpg`);
          await renderStill({ composition, serveUrl, inputProps, imageFormat: "jpeg", jpegQuality: 92, frame: 0, output: file });
          console.log(`  ${path.relative(process.cwd(), file)}`);
        }
      }
    }
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const onlyArg = argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").map((s) => s.trim())) : null;
  const cards = await build(only);
  const samplesArg = argv.find((a) => a.startsWith("--samples"));
  if (samplesArg) {
    const list = samplesArg.includes("=") ? samplesArg.slice(samplesArg.indexOf("=") + 1).split(",").map((s) => s.trim()).filter(Boolean) : [];
    await renderSamples(cards, list);
  }
  if (argv.includes("--render")) await render(cards, argv.includes("--transparent"), argv.includes("--card-only"));
  const framesArg = argv.find((a) => a.startsWith("--frames="));
  if (framesArg) await renderFrames(cards, framesArg.slice("--frames=".length).split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n)));
  if (argv.includes("--video")) await renderVideo(cards);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
