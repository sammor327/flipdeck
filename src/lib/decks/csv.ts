// Reader for the co-stream control panel's "Deck List Database" sheet — a
// TRANSPOSED CSV where each deck is a COLUMN: labelled rows for Deck Name /
// Event Name / Player Name at the top, then the decklist as one freeform line
// per row, in exactly the text format parseDecklist() reads ("Legend:",
// "3 Stupefy", "MainDeck:", "6 Mind Rune", …).
//
// Pure and browser-safe: the batch script hands the file's TEXT in, and gets
// per-deck paste text back out; parsing/resolution stays with parse.ts and
// the catalog like every other path into the plate.

/** Minimal RFC 4180 parser — quoted fields (with commas, quotes, newlines). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  // Strip a BOM so the first header cell compares clean.
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export interface CsvDeck {
  /** The sheet's Deck Name cell — becomes the output filename. */
  name: string;
  event: string;
  player: string;
  /** The column's decklist lines joined into parseDecklist() paste text. */
  list: string;
}

/** Case-insensitive match of a label row ("Deck Name") by its first cell. */
function labelRow(rows: string[][], label: string): string[] | null {
  return rows.find((r) => (r[0] ?? "").trim().toLowerCase() === label) ?? null;
}

/**
 * Every deck column in the sheet, skipping columns with no name or no list.
 * The decklist body is everything below the "Deck Info" label row.
 */
export function decksFromCsv(text: string): CsvDeck[] {
  const rows = parseCsv(text);
  const names = labelRow(rows, "deck name");
  if (!names) throw new Error('not a deck database CSV — no "Deck Name" row');
  const events = labelRow(rows, "event name") ?? [];
  const players = labelRow(rows, "player name") ?? [];
  const bodyStart = rows.findIndex((r) => (r[0] ?? "").trim().toLowerCase() === "deck info");
  if (bodyStart < 0) throw new Error('not a deck database CSV — no "Deck Info" row');

  const out: CsvDeck[] = [];
  for (let col = 1; col < names.length; col += 1) {
    const name = (names[col] ?? "").trim();
    if (!name) continue;
    const lines = rows
      .slice(bodyStart)
      .map((r) => (r[col] ?? "").trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    out.push({
      name,
      event: (events[col] ?? "").trim(),
      player: (players[col] ?? "").trim(),
      list: lines.join("\n"),
    });
  }
  return out;
}
