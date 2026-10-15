// Freeform decklist text → the same shape decklists.ts authors by hand.
//
// This is the paste side of the decklist web tool: tolerant on the way in
// (section headers in any casing, "3 X" / "3x X" / "X x3" / bare-name lines,
// bullets, blank lines), canonical on the way out via serialize(), so the
// page's structured edits and the textarea can round-trip through one text
// form without drifting.
//
// Parsing is pure and browser-safe — name RESOLUTION (does this card exist,
// what does it cost) happens against the catalog on the server, not here.

export interface ParsedEntry {
  name: string;
  qty: number;
}

export interface ParsedDeck {
  legend: string | null;
  champion: string | null;
  battlefields: string[];
  runes: [string, number][];
  main: ParsedEntry[];
  sideboard: ParsedEntry[];
  /** Non-fatal oddities in the paste — duplicate merges, extra legends, junk lines. */
  warnings: string[];
}

type SectionId = "legend" | "champion" | "battlefields" | "runes" | "main" | "sideboard";

/** Header aliases, checked against a lowercased line with counts/colons stripped. */
const SECTION_ALIASES: Record<string, SectionId> = {
  legend: "legend",
  champion: "champion",
  battlefield: "battlefields",
  battlefields: "battlefields",
  rune: "runes",
  runes: "runes",
  "rune pool": "runes",
  "rune deck": "runes",
  main: "main",
  deck: "main",
  maindeck: "main",
  "main deck": "main",
  mainboard: "main",
  side: "sideboard",
  sideboard: "sideboard",
  "side board": "sideboard",
};

/** "Main Deck (40):" → "main deck"; null when the line isn't a header. */
function headerOf(line: string): SectionId | null {
  const stripped = line
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[\d:×x-]+$/g, " ")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return SECTION_ALIASES[stripped] ?? null;
}

/** Annotation lines that ride along in exports — comments, not cards. */
function isComment(line: string): boolean {
  return /^note\b/i.test(line) || /^deck name\b/i.test(line) || /^\[.*\]$/.test(line);
}

/** "3 Stupefy" / "3x Stupefy" / "x3 Stupefy" / "Stupefy x3" / "Stupefy". */
function entryOf(raw: string): ParsedEntry | null {
  const line = raw.replace(/^[\s\-–—•*·]+/, "").trim();
  if (!line || isComment(line)) return null;

  let m = line.match(/^(?:x\s*)?(\d+)\s*[x×]?\s+(.+)$/i);
  if (m) return { name: m[2].trim(), qty: parseInt(m[1], 10) };
  m = line.match(/^(.+?)\s*[x×]\s*(\d+)$/i);
  if (m) return { name: m[1].trim(), qty: parseInt(m[2], 10) };
  m = line.match(/^(.+?)\s+(\d+)$/);
  if (m && headerOf(m[1]) === "runes") return null; // "Runes 12" is a header, not a card
  return { name: line, qty: 1 };
}

/** Append to a section, merging a repeated name into one entry with a warning. */
function push(list: ParsedEntry[], entry: ParsedEntry, section: string, warnings: string[]) {
  const existing = list.find((e) => e.name.toLowerCase() === entry.name.toLowerCase());
  if (existing) {
    existing.qty += entry.qty;
    warnings.push(`"${entry.name}" appears twice in ${section} — merged into ${existing.qty} copies.`);
  } else {
    list.push({ ...entry });
  }
}

export function parseDecklist(text: string): ParsedDeck {
  const deck: ParsedDeck = {
    legend: null,
    champion: null,
    battlefields: [],
    runes: [],
    main: [],
    sideboard: [],
    warnings: [],
  };
  let section: SectionId = "main";

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    // "Legend: Diana, Scorn of the Moon" — header and value on one line. The
    // colon split only applies to the single-value sections; a card name's own
    // commas are untouched.
    const inlineMatch = line.match(/^([A-Za-z ]+?)\s*:\s*(.+)$/);
    const inlineSection = inlineMatch ? headerOf(inlineMatch[1]) : null;

    // The inline reading wins over the bare-header one: headerOf() strips
    // trailing digits/x, so "Champion: X" would otherwise read as a header
    // and drop the name.
    if (inlineSection && inlineMatch) {
      section = inlineSection;
      applyLine(deck, section, inlineMatch[2].trim());
      continue;
    }
    const header = headerOf(line);
    if (header) {
      section = header;
      continue;
    }
    applyLine(deck, section, line);
  }
  return deck;
}

function applyLine(deck: ParsedDeck, section: SectionId, line: string) {
  const entry = entryOf(line);
  if (!entry) return;

  switch (section) {
    case "legend":
      if (deck.legend) deck.warnings.push(`More than one legend listed — keeping "${deck.legend}".`);
      else deck.legend = entry.name;
      break;
    case "champion":
      if (deck.champion) deck.warnings.push(`More than one champion listed — keeping "${deck.champion}".`);
      else deck.champion = entry.name;
      break;
    case "battlefields":
      if (deck.battlefields.some((b) => b.toLowerCase() === entry.name.toLowerCase())) {
        deck.warnings.push(`Battlefield "${entry.name}" listed twice — kept once.`);
      } else {
        deck.battlefields.push(entry.name);
      }
      break;
    case "runes": {
      // "7 Chaos" parses as qty 7 name Chaos; "Chaos" alone means 1. Exports
      // often write "6 Mind Rune" — the redundant suffix is dropped so the
      // domain matches its icon and legality check.
      const domain = entry.name.replace(/\s+runes?$/i, "");
      const existing = deck.runes.find(([d]) => d.toLowerCase() === domain.toLowerCase());
      if (existing) existing[1] += entry.qty;
      else deck.runes.push([domain, entry.qty]);
      break;
    }
    case "main":
      push(deck.main, entry, "the main deck", deck.warnings);
      break;
    case "sideboard":
      push(deck.sideboard, entry, "the sideboard", deck.warnings);
      break;
  }
}

/**
 * Canonical text form. parseDecklist(serialize(d)) reproduces d (minus
 * warnings), which is what lets the structured view edit the textarea.
 */
export function serializeDecklist(deck: ParsedDeck): string {
  const blocks: string[] = [];
  if (deck.legend) blocks.push(`Legend: ${deck.legend}`);
  if (deck.champion) blocks.push(`Champion: ${deck.champion}`);
  if (deck.battlefields.length) blocks.push(["Battlefields:", ...deck.battlefields].join("\n"));
  if (deck.runes.length) blocks.push(["Runes:", ...deck.runes.map(([d, n]) => `${n} ${d}`)].join("\n"));
  if (deck.main.length) blocks.push(["Main:", ...deck.main.map((e) => `${e.qty} ${e.name}`)].join("\n"));
  if (deck.sideboard.length) blocks.push(["Sideboard:", ...deck.sideboard.map((e) => `${e.qty} ${e.name}`)].join("\n"));
  return blocks.join("\n\n") + "\n";
}

// ── Legality (warn-only) ─────────────────────────────────────────────────────

export const RUNE_DOMAINS = ["Body", "Calm", "Chaos", "Fury", "Mind", "Order"];

/**
 * Riftbound deck expectations: 40-card main deck counting the chosen champion,
 * at most 3 copies of a name, exactly 12 runes, 3 battlefields when listed.
 * These are surfaced as warnings, never as blocks — brews and partial lists
 * still render.
 */
export function checkLegality(deck: ParsedDeck): string[] {
  const out: string[] = [];

  const mainCards = deck.main.reduce((t, e) => t + e.qty, 0);
  const withChampion = mainCards + (deck.champion ? 1 : 0);
  if (mainCards > 0 && withChampion !== 40) {
    out.push(
      `Main deck is ${withChampion} cards${deck.champion ? " counting the champion" : ""} — a legal deck plays 40.`
    );
  }

  for (const e of deck.main) {
    const championCopy = deck.champion && e.name.toLowerCase() === deck.champion.toLowerCase() ? 1 : 0;
    if (e.qty + championCopy > 3) out.push(`${e.qty + championCopy}× "${e.name}" — the limit is 3 copies.`);
  }
  for (const e of deck.sideboard) {
    if (e.qty > 3) out.push(`${e.qty}× "${e.name}" in the sideboard — the limit is 3 copies.`);
  }

  const runeTotal = deck.runes.reduce((t, [, n]) => t + n, 0);
  if (deck.runes.length > 0 && runeTotal !== 12) out.push(`Rune pool is ${runeTotal} — a legal pool is 12.`);
  for (const [domain] of deck.runes) {
    if (!RUNE_DOMAINS.some((d) => d.toLowerCase() === domain.toLowerCase())) {
      out.push(`"${domain}" is not a rune domain (${RUNE_DOMAINS.join(", ")}).`);
    }
  }

  if (deck.battlefields.length > 0 && deck.battlefields.length !== 3) {
    out.push(`${deck.battlefields.length} battlefield${deck.battlefields.length === 1 ? "" : "s"} listed — decks play 3.`);
  }
  return out;
}
