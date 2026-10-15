// Visual tokens for social media output — one source of truth shared by the
// static PNG renderer (render.ts) and the Remotion video (src/remotion).
// Dark-theme values mirror the app's design tokens in src/app/globals.css;
// brand values come from the Turn'em Sideways package (Purple colorway logo,
// Aktiv Grotesk type).

export const PAGE = "#0d0d0d";
export const SURFACE = "#1a1a19";
export const SURFACE_2 = "#222220";
export const INK = "#ffffff";
export const INK_2 = "#c3c2b7";
export const MUTED = "#898781";
export const BORDER = "rgba(255,255,255,0.1)";
export const GOOD = "#0ca30c";
export const BAD = "#d03b3b";

// ── Turn'em Sideways brand (BlueGreen colorway) ──────────────────────────────
export const TES_BLUE = "#11b6fb"; // logo gradient start
export const TES_GREEN = "#1bef19"; // logo gradient end
// TES_GREEN reads close to the semantic "price up" green — use TES_BLUE for
// solid accents (badges, chips) and keep the gradient for decorative chrome
// so delta colors stay unambiguous.
export const TES_NAME = "TURN'EM SIDEWAYS";

// Akzidenz-Grotesk Next ships one family name PER WEIGHT in its TTF name
// tables ("Akzidenz-Grotesk Next Regular" / "… Med" / "… XBold"), so the SVG
// renderer (resvg/fontdb) must select by family. Chrome (the video) instead
// registers all three under one family via @remotion/fonts.
export const FONT_BODY = "Akzidenz-Grotesk Next Regular, Segoe UI, Arial, Helvetica, sans-serif";
export const FONT_MEDIUM = "Akzidenz-Grotesk Next Med, Segoe UI, Arial, Helvetica, sans-serif";
export const FONT_HEAVY = "Akzidenz-Grotesk Next XBold, Segoe UI, Arial, Helvetica, sans-serif";
export const VIDEO_FONT = "Akzidenz-Grotesk Next, Segoe UI, Arial, Helvetica, sans-serif";
