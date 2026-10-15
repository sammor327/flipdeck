// The italic Akzidenz-Grotesk Next cuts the player cards set their display
// type in, registered under the same family as the upright cuts in
// ../fonts so `fontStyle: "italic"` picks the real italic rather than a
// synthetic slant.
//
// Sam's mockup PSD is set in the CONDENSED italics (XBoldCndIta /
// LightCndIta), which exist on this machine only as Adobe Fonts activations,
// not as files. The card approximates them by squeezing these cuts to 84%
// width (see CND in PlayerCard.tsx). Dropping the condensed TTFs into
// public/brand/fonts and pointing this list at them is the whole upgrade.
import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
import "../fonts";

const FAMILY = "Akzidenz-Grotesk Next";

(
  [
    ["AkzidGrtskNext-LightItalic.ttf", "300"],
    ["AkzidGrtskNext-ExtraBoldIt.ttf", "800"],
    ["AkzidGrtskNext-BlackIt.ttf", "900"],
  ] as const
).forEach(([file, weight]) => {
  loadFont({ family: FAMILY, url: staticFile(`brand/fonts/${file}`), weight, style: "italic" }).catch((e) => {
    // eslint-disable-next-line no-console
    console.warn(`[players] brand italic ${file} failed to load — using fallback:`, e);
  });
});
