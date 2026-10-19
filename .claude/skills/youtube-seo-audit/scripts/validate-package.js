// QA gate for a finished audit CSV. Run this before handing the file over.
//
//   node validate-package.js --csv out.csv [--runtimes runtimes.json]
//                            [--title-col recommended_title] [--desc-col new_description]
//                            [--tags-col tags] [--id-col video_id] [--ban "—" "…"]
//
// --runtimes is {videoId: seconds}; without it, chapters are still checked for
// ordering and spacing but not for running past the end of the video.
//
// Checks, and why each one exists:
//   * YouTube silently rejects a tag block over 500 chars, a description over
//     5000, or a title over 100 — you find out by having your paste not stick.
//   * Chapters only activate if the list starts at 0:00, ascends, and keeps
//     >=10s between entries. One bad line disables chapters for the whole video.
//   * A chapter past the runtime means a timestamp was estimated, not measured.
//   * --ban catches characters a channel has decided it does not use.
const fs = require("fs");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}
function argList(name) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return [];
  const out = [];
  for (let j = i + 1; j < process.argv.length && !process.argv[j].startsWith("--"); j++) out.push(process.argv[j]);
  return out;
}

const CSV = arg("csv");
if (!CSV) {
  console.error("usage: validate-package.js --csv <file.csv> [--runtimes <file.json>] [--ban <chars>]");
  process.exit(1);
}

// Full RFC 4180 parse rather than a split on commas: descriptions contain
// commas, quotes and newlines, and a naive parse hides real breakage.
function parseCsv(text) {
  const rows = [];
  let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\r" && text[i + 1] === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; i++; }
    else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const rows = parseCsv(fs.readFileSync(CSV, "utf8").replace(/^﻿/, ""));
const header = rows[0];
const col = (name) => {
  const i = header.indexOf(name);
  if (i === -1) console.error(`  (no column "${name}" — skipping those checks)`);
  return i;
};

const ID = col(arg("id-col", "video_id"));
const TITLE = col(arg("title-col", "recommended_title"));
const DESC = col(arg("desc-col", "new_description"));
const TAGS = col(arg("tags-col", "tags"));
const BAN = argList("ban");
const runtimes = arg("runtimes") ? JSON.parse(fs.readFileSync(arg("runtimes"), "utf8")) : null;

const LIMITS = { title: 100, desc: 5000, tags: 500 };
let failed = 0;
const widths = new Set(rows.map((r) => r.length));
if (widths.size > 1) {
  console.log(`FAIL  ragged CSV: rows have ${[...widths].join("/")} columns`);
  failed++;
}

for (const r of rows.slice(1)) {
  const id = ID > -1 ? r[ID] : "(row)";
  const problems = [];

  const title = TITLE > -1 ? r[TITLE] : "";
  const desc = DESC > -1 ? r[DESC] : "";
  const tags = TAGS > -1 ? r[TAGS] : "";
  if (title.length > LIMITS.title) problems.push(`title ${title.length}/${LIMITS.title}`);
  if (desc.length > LIMITS.desc) problems.push(`description ${desc.length}/${LIMITS.desc}`);
  if (tags.length > LIMITS.tags) problems.push(`tags ${tags.length}/${LIMITS.tags}`);

  for (const ch of BAN) {
    const n = (title + desc).split(ch).length - 1;
    if (n) problems.push(`${n}x banned "${ch}"`);
  }

  // A chapter line is a timestamp at the start of a line followed by a label.
  const ts = [...desc.matchAll(/^(?:(\d+):)?(\d+):(\d\d)\s+\S/gm)].map((m) =>
    (m[1] ? +m[1] * 3600 : 0) + +m[2] * 60 + +m[3]
  );
  if (ts.length) {
    if (ts.length < 3) problems.push(`only ${ts.length} chapters (YouTube needs 3+)`);
    if (ts[0] !== 0) problems.push("first chapter is not 0:00");
    for (let i = 1; i < ts.length; i++) {
      if (ts[i] <= ts[i - 1]) { problems.push(`chapters not ascending at ${ts[i]}s`); break; }
      if (ts[i] - ts[i - 1] < 10) { problems.push(`<10s gap at ${ts[i]}s`); break; }
    }
    if (runtimes && runtimes[id] != null) {
      const over = ts.filter((t) => t > runtimes[id]);
      if (over.length) problems.push(`${over.length} chapter(s) past the ${runtimes[id]}s runtime`);
    }
  }

  const label = `${String(ts.length).padStart(3)} chapters  title ${String(title.length).padStart(3)}  tags ${String(tags.length).padStart(3)}  desc ${String(desc.length).padStart(4)}`;
  console.log(`${problems.length ? "FAIL " : "ok   "}${String(id).padEnd(14)} ${label}${problems.length ? "  -> " + problems.join("; ") : ""}`);
  if (problems.length) failed++;
}

console.log(`\n${rows.length - 1} row(s), ${failed} with problems`);
process.exit(failed ? 1 : 0);
