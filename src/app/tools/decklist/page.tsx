// The decklist plate tool lives OUTSIDE the (app) group on purpose: it is a
// local content-production surface, not a FlipDeck account feature, so it
// skips the auth + Prisma work the app shell does on every request.
import type { Metadata } from "next";
import { DecklistTool } from "./DecklistTool";

export const metadata: Metadata = {
  title: "Decklist Plate — Turn'em Sideways",
  description: "Paste a Riftbound decklist, get a TES-styled 1920×1080 plate.",
};

export default function DecklistToolPage() {
  return <DecklistTool />;
}
