// Akzidenz-Grotesk Next for the Pre-Rift rebuild, loaded so it can never hold a render hostage.
//
// 2026-10-15: every chunk of a long render died ~2 min in with a font delayRender "not cleared". A handle
// opened at module load gets stranded in a page that evaluates the bundle but never renders a frame (its
// timers never run, so even an 8 s fallback there never fired). So nothing here opens a handle at module
// load: the faces start loading, and useBrandFonts() holds the composition, from inside the component,
// until they land or 8 s pass.
import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";

const FAMILY = "Akzidenz-Grotesk Next";
const FACES = [
  ["AkzidGrtskNext-Regular.ttf", "400"],
  ["AkzidGrtskNext-Med.ttf", "500"],
  ["AkzidGrtskNext-ExtraBold.ttf", "800"],
] as const;

const loaded: Promise<unknown> =
  typeof document === "undefined"
    ? Promise.resolve()
    : Promise.all(
        FACES.map(([file, weight]) => {
          const face = new FontFace(FAMILY, `url('${staticFile(`brand/fonts/${file}`)}') format('truetype')`, { weight });
          document.fonts.add(face);
          return face.load().catch(() => null);
        }),
      );

export function useBrandFonts() {
  const [handle] = useState(() => delayRender("Pre-Rift brand fonts (8 s cap)"));
  useEffect(() => {
    let done = false;
    const finish = () => { if (!done) { done = true; continueRender(handle); } };
    loaded.then(finish);
    const t = setTimeout(finish, 8000);
    return () => clearTimeout(t);
  }, [handle]);
}
