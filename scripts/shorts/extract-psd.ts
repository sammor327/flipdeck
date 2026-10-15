// Extract a transparent character render from a layered PSD (thumbnail-asset
// PSDs keep the figure on its own layer over a backdrop). Composites all
// visible non-background raster layers, auto-crops to the alpha bounding box,
// and writes a PNG via ffmpeg rawvideo (no native canvas dependency).
//
//   npx tsx scripts/shorts/extract-psd.ts <file.psd> <out.png> [--list]
//   npx tsx scripts/shorts/extract-psd.ts <file.psd> <out.png> --layers "name1,name2"
//   npx tsx scripts/shorts/extract-psd.ts <file.psd> <out.png> --mask-from "name1,name2"
//
// --mask-from is the high-fidelity path: ffmpeg flattens the PSD (honoring
// Photoshop blend modes the src-over compositor can't), then the union of the
// named layers' alpha becomes the cutout mask.
import { execFileSync } from "child_process";
import { readFileSync, rmSync, writeFileSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import { initializeCanvas, readPsd, type Layer } from "ag-psd";

// No native canvas in Node — ag-psd only needs an ImageData factory for
// useImageData decoding.
initializeCanvas(
  () => {
    throw new Error("canvas rendering not available in this script");
  },
  (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4), colorSpace: "srgb" }) as ImageData
);

function flatten(layers: Layer[] | undefined, out: Layer[] = []): Layer[] {
  for (const l of layers ?? []) {
    if (l.children) flatten(l.children, out);
    else out.push(l);
  }
  return out;
}

function main() {
  const [psdPath, outPath, ...rest] = process.argv.slice(2);
  if (!psdPath || !outPath) throw new Error("usage: extract-psd.ts <file.psd> <out.png> [--list | --layers a,b]");
  const psd = readPsd(readFileSync(psdPath), { useImageData: true, skipCompositeImageData: true });
  const layers = flatten(psd.children);

  if (rest.includes("--list")) {
    for (const l of layers) {
      console.log(
        `"${l.name}" hidden=${l.hidden ?? false} opacity=${l.opacity ?? 1} ` +
          `bounds=${l.left},${l.top}..${l.right},${l.bottom} hasPixels=${!!l.imageData}`
      );
    }
    return;
  }

  const maskFrom = rest.includes("--mask-from")
    ? rest[rest.indexOf("--mask-from") + 1].split(",").map((s) => s.trim().toLowerCase())
    : null;
  if (maskFrom) {
    const W = psd.width;
    const H = psd.height;
    // ffmpeg-flattened composite (correct blend modes), as raw RGBA
    const flat = execFileSync(
      ffmpegPath as unknown as string,
      ["-i", psdPath, "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
      { maxBuffer: W * H * 4 + 1024 * 1024 }
    );
    const mask = new Uint8Array(W * H);
    const maskLayers = layers.filter(
      (l) => l.imageData && !l.hidden && maskFrom.includes((l.name ?? "").toLowerCase())
    );
    if (!maskLayers.length) throw new Error("no mask layers matched — run with --list to inspect");
    console.log(`mask from: ${maskLayers.map((l) => `"${l.name}"`).join(", ")}`);
    for (const l of maskLayers) {
      const img = l.imageData!;
      const { left = 0, top = 0 } = l;
      const op = l.opacity ?? 1;
      for (let y = 0; y < img.height; y++) {
        const dy = y + top;
        if (dy < 0 || dy >= H) continue;
        for (let x = 0; x < img.width; x++) {
          const dx = x + left;
          if (dx < 0 || dx >= W) continue;
          const a = Math.round(img.data[(y * img.width + x) * 4 + 3] * op);
          const d = dy * W + dx;
          if (a > mask[d]) mask[d] = a;
        }
      }
    }
    for (let i = 0; i < W * H; i++) flat[i * 4 + 3] = mask[i];
    writeCropped(flat instanceof Uint8Array ? flat : new Uint8Array(flat), W, H, outPath);
    return;
  }

  const wanted = rest.includes("--layers")
    ? rest[rest.indexOf("--layers") + 1].split(",").map((s) => s.trim().toLowerCase())
    : null;
  // Heuristic when no explicit layers: every visible raster layer that isn't a
  // full-canvas backdrop (background layers span the whole document).
  const chosen = layers.filter((l) => {
    if (!l.imageData || l.hidden) return false;
    if (wanted) return wanted.includes((l.name ?? "").toLowerCase());
    const w = (l.right ?? 0) - (l.left ?? 0);
    const h = (l.bottom ?? 0) - (l.top ?? 0);
    const fullCanvas = w >= psd.width * 0.98 && h >= psd.height * 0.98;
    const looksLikeBg = /back|bg|fond|background/i.test(l.name ?? "");
    return !(fullCanvas && looksLikeBg) && !(fullCanvas && (l.name ?? "").toLowerCase() === "layer 0");
  });
  if (!chosen.length) throw new Error("no layers matched — run with --list to inspect");
  console.log(`compositing: ${chosen.map((l) => `"${l.name}"`).join(", ")}`);

  // src-over composite into a document-sized RGBA buffer
  const W = psd.width;
  const H = psd.height;
  const buf = new Uint8Array(W * H * 4);
  for (const l of chosen) {
    const img = l.imageData!;
    const lw = img.width;
    const { left = 0, top = 0 } = l;
    const op = l.opacity ?? 1;
    for (let y = 0; y < img.height; y++) {
      const dy = y + top;
      if (dy < 0 || dy >= H) continue;
      for (let x = 0; x < lw; x++) {
        const dx = x + left;
        if (dx < 0 || dx >= W) continue;
        const s = (y * lw + x) * 4;
        const a = (img.data[s + 3] / 255) * op;
        if (a === 0) continue;
        const d = (dy * W + dx) * 4;
        const da = buf[d + 3] / 255;
        const outA = a + da * (1 - a);
        for (let c = 0; c < 3; c++) {
          buf[d + c] = Math.round((img.data[s + c] * a + buf[d + c] * da * (1 - a)) / (outA || 1));
        }
        buf[d + 3] = Math.round(outA * 255);
      }
    }
  }

  writeCropped(buf, W, H, outPath);
}

/** Auto-crop to the alpha bounding box (a > 16, small margin) and write a PNG. */
function writeCropped(buf: Uint8Array, W: number, H: number, outPath: string) {
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (buf[(y * W + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error("layer composite is fully transparent");
  const M = 8;
  minX = Math.max(0, minX - M); minY = Math.max(0, minY - M);
  maxX = Math.min(W - 1, maxX + M); maxY = Math.min(H - 1, maxY + M);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const crop = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    crop.set(buf.subarray(((y + minY) * W + minX) * 4, ((y + minY) * W + minX + cw) * 4), y * cw * 4);
  }

  const rawPath = path.join(path.dirname(outPath), `.psd-extract-${process.pid}.raw`);
  writeFileSync(rawPath, crop);
  execFileSync(
    ffmpegPath as unknown as string,
    ["-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${cw}x${ch}`, "-i", rawPath, "-frames:v", "1", outPath],
    { stdio: "pipe" }
  );
  rmSync(rawPath);
  console.log(`wrote ${outPath} (${cw}x${ch}, cropped from ${W}x${H})`);
}

main();
