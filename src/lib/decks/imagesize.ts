// Read an image's pixel dimensions from its header.
//
// Needed because battlefield scans arrive in two orientations depending on
// which catalog knew the card: Rift Registry serves them PORTRAIT with the card
// turned 90° (744×1039), while the TCGplayer CDN serves them already LANDSCAPE
// as printed (437×313). Rotating unconditionally left Vendetta battlefields
// standing on end, so the renderer has to be told which is which.
//
// Hand-rolled rather than pulling in an image library: this reads a few bytes
// of header and the repo has no image dependency to reuse.

import { readFileSync } from "fs";

export interface ImageSize {
  width: number;
  height: number;
}

/** PNG, JPEG and WebP (VP8/VP8L/VP8X). Returns null for anything unrecognised. */
export function imageSize(file: string): ImageSize | null {
  const buf = readFileSync(file);

  // PNG: IHDR is always the first chunk, at a fixed offset.
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }

  // WebP: RIFF container, then a VP8/VP8L/VP8X chunk that carries the size.
  if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const kind = buf.toString("ascii", 12, 16);
    if (kind === "VP8X") {
      return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    }
    if (kind === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (kind === "VP8 ") {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
  }

  // JPEG: walk the segments to the start-of-frame, which carries the size.
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let off = 2;
    while (off + 9 < buf.length) {
      if (buf[off] !== 0xff) {
        off += 1;
        continue;
      }
      const marker = buf[off + 1];
      // SOF0..SOF15, skipping the non-frame markers in that range.
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5) };
      }
      off += 2 + buf.readUInt16BE(off + 2);
    }
  }

  return null;
}

/** True when the scan is wider than it is tall, i.e. already printed-side-up. */
export function isLandscape(file: string): boolean | null {
  const size = imageSize(file);
  return size ? size.width > size.height : null;
}
