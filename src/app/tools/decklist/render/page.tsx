// Chromeless 1920×1080 plate for OBS / vMix browser sources. The decklist
// travels IN the URL (?list=<encoded paste text>), so a scene's source is
// self-contained — no tool tab, no saved state, nothing to keep in sync:
//
//   /tools/decklist/render?list=…              full-screen graphic
//   /tools/decklist/render?list=…&transparent=1  overlay (page paints nothing behind)
//   /tools/decklist/render?list=…&sideboard=0    main board only
//
// The tool page's "copy stream URL" button builds these.
import type { Metadata } from "next";
import { LivePlate } from "./LivePlate";

export const metadata: Metadata = {
  title: "Decklist Plate — stream render",
};

export default function RenderPage({
  searchParams,
}: {
  searchParams: { list?: string; transparent?: string; sideboard?: string };
}) {
  return (
    <LivePlate
      list={searchParams.list ?? ""}
      transparent={searchParams.transparent === "1"}
      showSideboard={searchParams.sideboard !== "0"}
    />
  );
}
