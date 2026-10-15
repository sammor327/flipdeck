// Turn'em Sideways brand assets for the social output. The package (logo
// colorways + Aktiv Grotesk font family) lives in the owner's Drive; the
// pieces the renderers need are vendored under public/brand/:
//   tes-logo.svg / tes-logo.png   Full logo, Purple colorway (the SVG master)
//   fonts/AktivGrotesk-*.ttf      Regular / Medium / XBold
//
// NOTE: Aktiv Grotesk is a licensed typeface (via the owner's Adobe Fonts
// account — see the package's "Link to Adobe Font.txt"). Keep this repo
// private or move the fonts out of git before open-sourcing.
//
// Every loader degrades to null/[] when an asset is missing so an incomplete
// checkout still renders (system fonts, text wordmark) rather than crashing
// the daily post.

import { existsSync, readFileSync } from "fs";
import { join } from "path";

const BRAND_DIR = join(process.cwd(), "public", "brand");

/** Logo aspect ratio (2000×866 viewBox): height = width × this. */
export const TES_LOGO_ASPECT = 866 / 2000;

let cachedLogo: string | null | undefined;

/** The rasterized logo as a data URI for SVG embedding; null when absent. */
export function tesLogoDataUri(): string | null {
  if (cachedLogo !== undefined) return cachedLogo;
  const path = join(BRAND_DIR, "tes-logo.png");
  cachedLogo = existsSync(path) ? `data:image/png;base64,${readFileSync(path).toString("base64")}` : null;
  return cachedLogo;
}

/** Absolute paths of the brand font files that exist, for resvg. */
export function tesFontFiles(): string[] {
  return ["AkzidGrtskNext-Regular.ttf", "AkzidGrtskNext-Med.ttf", "AkzidGrtskNext-ExtraBold.ttf"]
    .map((f) => join(BRAND_DIR, "fonts", f))
    .filter(existsSync);
}

// ── Background plates (the brand's own 1920×1080 exports, used verbatim) ─────
// GenericBG1/2/3.png are the user-supplied plates: dark grain with the brand's
// glowing arrow clusters. They are landscape; the renderers cover-crop them to
// the 1080×1920 canvas with a per-plate anchor chosen so the arrows land in
// zones the layout keeps free of text.

export type PlateName = "plain" | "arrows-right" | "arrows-left";

interface PlateMeta {
  file: string;
  /** resvg <image> preserveAspectRatio alignment for the cover crop. */
  align: "xMinYMid" | "xMidYMid" | "xMaxYMid";
  /** CSS object-position for the video's cover crop. */
  objectPosition: string;
}

export const PLATES: Record<PlateName, PlateMeta> = {
  plain: { file: "GenericBG3.png", align: "xMidYMid", objectPosition: "center" },
  "arrows-left": { file: "GenericBG2.png", align: "xMinYMid", objectPosition: "left center" },
  "arrows-right": { file: "GenericBG1.png", align: "xMaxYMid", objectPosition: "right center" },
};

export interface PlateRef {
  dataUri: string;
  align: PlateMeta["align"];
}

/** Plate as a data URI + crop alignment for the SVG renderer; null if absent. */
const plateCache = new Map<PlateName, PlateRef | null>();
export function tesPlate(name: PlateName): PlateRef | null {
  if (plateCache.has(name)) return plateCache.get(name)!;
  const meta = PLATES[name];
  const path = join(BRAND_DIR, "bg", meta.file);
  const ref = existsSync(path)
    ? { dataUri: `data:image/png;base64,${readFileSync(path).toString("base64")}`, align: meta.align }
    : null;
  plateCache.set(name, ref);
  return ref;
}
