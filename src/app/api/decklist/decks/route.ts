// The control panel's saved-deck store: a JSON file at the repo root
// (decklist-saves.json, gitignored) holding saved decks plus the one deck
// currently "live" on the stable OBS URL. Read/written whole — this is a
// single-operator local tool, not a database.
//
//   GET               → PanelState
//   POST {action: "save",   deck}   upsert by name
//   POST {action: "delete", name}
//   POST {action: "live",   live}   push a deck to the stream render page
import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { PanelState } from "@/lib/decks/panel";

export const dynamic = "force-dynamic";

const STORE = path.join(process.cwd(), "decklist-saves.json");

const DeckSchema = z.object({
  name: z.string().min(1).max(60),
  list: z.string().min(1).max(20000),
  transparent: z.boolean(),
  showSideboard: z.boolean(),
});

const BodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), deck: DeckSchema }),
  z.object({ action: z.literal("delete"), name: z.string().min(1) }),
  z.object({ action: z.literal("live"), live: DeckSchema }),
]);

function load(): PanelState {
  if (!existsSync(STORE)) return { decks: [], live: null };
  try {
    return JSON.parse(readFileSync(STORE, "utf8")) as PanelState;
  } catch {
    // A corrupt store must not brick the panel; start fresh rather than throw.
    return { decks: [], live: null };
  }
}

function persist(state: PanelState) {
  writeFileSync(STORE, JSON.stringify(state, null, 2));
}

export async function GET() {
  return NextResponse.json(load());
}

export async function POST(request: Request) {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const body = parsed.data;
  const state = load();

  switch (body.action) {
    case "save": {
      const deck = { ...body.deck, savedAt: Date.now() };
      const i = state.decks.findIndex((d) => d.name.toLowerCase() === deck.name.toLowerCase());
      if (i >= 0) state.decks[i] = deck;
      else state.decks.push(deck);
      break;
    }
    case "delete":
      state.decks = state.decks.filter((d) => d.name.toLowerCase() !== body.name.toLowerCase());
      break;
    case "live":
      state.live = { ...body.live, updatedAt: Date.now() };
      break;
  }
  persist(state);
  return NextResponse.json(state);
}
