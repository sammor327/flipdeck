// Akzidenz-Grotesk Next (Turn'em Sideways brand type) for the video. loadFont
// wires the FontFace API + Remotion's delayRender so no frame renders before
// the fonts are ready. Chrome registers all three files under one family with
// weights, unlike resvg (see tokens.ts). A missing file falls back to the
// Segoe UI stack rather than failing the render.
import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

const FAMILY = "Akzidenz-Grotesk Next";

const loads = (
  [
    ["AkzidGrtskNext-Regular.ttf", "400"],
    ["AkzidGrtskNext-Med.ttf", "500"],
    ["AkzidGrtskNext-ExtraBold.ttf", "800"],
  ] as const
).map(([file, weight]) =>
  loadFont({ family: FAMILY, url: staticFile(`brand/fonts/${file}`), weight }).catch((e) => {
    // eslint-disable-next-line no-console
    console.warn(`[video] brand font ${file} failed to load — using fallback:`, e);
  })
);

/**
 * Settles once every brand face is in (or has given up and fallen back), for
 * anything that measures text in the face: a canvas gauge before this point
 * reads the fallback font's widths. Never rejects.
 */
export const brandFontsReady: Promise<void> = Promise.all(loads).then(() => undefined);
