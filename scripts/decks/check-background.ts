// Verify a 1080x1350 background plate actually reaches the rendered pixels.
//
//   npm run f40:check                  # the First 40 carousels
//   npm run wpn:carousel:check         # the news carousel
//   npx tsx scripts/decks/check-background.ts --dir=out/news-carousel
//
// Worth its own check because the failure was invisible: an in-flow <Img>
// painted BENEATH its absolutely-positioned sibling fill, so every content
// slide rendered a flat #0d0d0d that looked like a plausible dark background.
// Nothing errored and nothing looked obviously broken; the only tell was that
// the plate's texture was missing.
//
// It samples points the slide layout always leaves empty (the outer margins)
// and asserts they match the plate. A flat fill fails on the first probe.
//
// `--dir` generalises it to any output tree laid out as <root>/<batch>/*.png on
// the same plate, so a second carousel series does not need a second decoder.
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import zlib from "zlib";

const PLATE = path.join(process.cwd(), "public", "brand", "f40", "background.png");

function outDir(): string {
  const arg = process.argv.slice(2).find((a) => a.startsWith("--dir="));
  return path.resolve(process.cwd(), arg ? arg.slice("--dir=".length) : path.join("out", "first40"));
}

/** Points inside the slide's padding, where no content is ever drawn. */
const PROBES: [number, number][] = [
  [12, 12],
  [1068, 12],
  [12, 1338],
  [1068, 1338],
  [1068, 675],
];

interface Bitmap {
  width: number;
  height: number;
  channels: number;
  data: Buffer;
}

/**
 * Just enough PNG to read pixels: 8-bit, non-interlaced, truecolour with or
 * without alpha. Hand-rolled rather than pulling in a dependency for one check.
 */
function decodePng(file: string): Bitmap {
  const buf = readFileSync(file);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`${file}: not a PNG`);

  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Buffer[] = [];

  for (let off = 8; off < buf.length; ) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const body = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      const depth = body[8];
      const colorType = body[9];
      const interlace = body[12];
      if (depth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
        throw new Error(`${file}: unsupported PNG (depth ${depth}, color ${colorType}, interlace ${interlace})`);
      }
      channels = colorType === 6 ? 4 : 3;
    } else if (type === "IDAT") {
      idat.push(body);
    } else if (type === "IEND") {
      break;
    }
    off += 12 + len;
  }

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(height * stride);

  // Undo the per-scanline filters (PNG spec §9).
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? out[(y - 1) * stride + x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[y * stride + x] = value & 0xff;
    }
  }
  return { width, height, channels, data: out };
}

function at(img: Bitmap, x: number, y: number): [number, number, number] {
  const i = y * img.width * img.channels + x * img.channels;
  return [img.data[i], img.data[i + 1], img.data[i + 2]];
}

function main() {
  const root = outDir();
  if (!existsSync(PLATE)) throw new Error(`missing plate: ${PLATE}`);
  if (!existsSync(root)) throw new Error(`no renders yet: ${root}`);
  const plate = decodePng(PLATE);

  let checked = 0;
  const bad: string[] = [];
  for (const deck of readdirSync(root)) {
    const dir = path.join(root, deck);
    if (!statSync(dir).isDirectory()) continue;
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".png"))) {
      // The cover is its own composite and deliberately does not use the plate.
      if (name.includes("cover")) continue;
      const png = decodePng(path.join(dir, name));
      checked += 1;
      for (const [x, y] of PROBES) {
        const got = at(png, x, y);
        const want = at(plate, x, y);
        const delta = Math.max(...got.map((v, i) => Math.abs(v - want[i])));
        if (delta > 2) {
          bad.push(`${deck}/${name} at (${x},${y}): rendered ${got.join(",")} vs plate ${want.join(",")}`);
          break;
        }
      }
    }
  }

  console.log(`checked ${checked} content slide(s) in ${path.relative(process.cwd(), root)} against ${path.relative(process.cwd(), PLATE)}`);
  if (bad.length) {
    console.error(`\n${bad.length} slide(s) are NOT showing the background plate:`);
    for (const b of bad) console.error(`  ${b}`);
    process.exit(1);
  }
  console.log("all content slides show the plate");
}

main();
