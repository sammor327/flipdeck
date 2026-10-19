// Edit-level audit of podcast shorts: where the picture jumps.
//   node scripts/wp/cut-audit.js <batchDir> <id>...
// Reads <batchDir>/props/<id>.json (segments) and <id>.props.json (cuts,
// inserts) and reports, on the short's own timeline:
//   joins      interior trims (segment boundaries) and how much was cut out
//   JUMP       a join on the SAME camera with nothing covering it: the frame
//              visibly jumps. A big removal reads as a deliberate jump cut
//              (WP67 02 and 07 kept two and three of these); a join that
//              coincides with a speaker change or sits under a full-screen
//              insert is invisible.
//   GLITCH     a JUMP that removes under 1.5 s: the two frames are nearly the
//              same, so the head just twitches and it reads as a dropped
//              frame, not an edit (WP67 05, struck: 0.40 s at 39.74 s). Fix:
//              widen the trim, hide it under an insert, or cut to another
//              speaker there.
//   FLASH      two picture changes 0.02 to 0.5 s apart (speaker cut, join,
//              insert in/out): a few frames of the wrong shot (WP67 06: a
//              takeover ending 0.1 s before a cut to Blevins)
//   short shot a speaker shot under 1.2 s
const fs = require("fs");
const path = require("path");
const [batch, ...ids] = process.argv.slice(2);
if (!batch || !ids.length) throw new Error("usage: cut-audit.js <batchDir> <id>...");
const FULL = new Set(["takeover", "graphic"]); // inserts that cover the whole frame
for (const id of ids) {
  const cfg = JSON.parse(fs.readFileSync(path.join(batch, "props", `${id}.json`), "utf8"));
  const p = JSON.parse(fs.readFileSync(path.join(batch, "props", `${id}.props.json`), "utf8"));
  const segs = cfg.segments ?? [{ startSec: cfg.startSec, endSec: cfg.endSec }];
  const joins = [];
  let t = 0;
  segs.forEach((s, i) => { t += s.endSec - s.startSec; if (i < segs.length - 1) joins.push({ at: t, removed: segs[i + 1].startSec - s.endSec }); });
  const cuts = p.cuts.map((c) => ({ feed: c.feed, from: c.fromMs / 1000, to: c.toMs / 1000 }));
  const inserts = (p.inserts || []).map((s) => ({ type: s.type, from: s.startMs / 1000, to: (s.startMs + s.durationMs) / 1000 }));
  const feedAt = (x) => (cuts.find((c) => x >= c.from && x < c.to) || {}).feed;
  const covered = (x) => inserts.some((s) => FULL.has(s.type) && x >= s.from + 0.05 && x <= s.to - 0.05);
  const events = [];
  const lines = [];
  let jumps = 0, glitches = 0;
  for (const j of joins) {
    const before = feedAt(j.at - 0.02), after = feedAt(j.at + 0.02);
    const jump = before === after && !covered(j.at);
    const glitch = jump && j.removed < 1.5;
    jumps += jump ? 1 : 0; glitches += glitch ? 1 : 0;
    lines.push(`  join @${j.at.toFixed(2)}s removes ${j.removed.toFixed(2)}s  ${before}->${after}${covered(j.at) ? " (under insert)" : ""}${glitch ? "  GLITCH" : jump ? "  JUMP" : ""}`);
    if (!covered(j.at)) events.push({ at: j.at, what: jump ? "jump" : "join" });
  }
  cuts.slice(1).forEach((c) => events.push({ at: c.from, what: `cut->${c.feed}` }));
  inserts.forEach((s) => { events.push({ at: s.from, what: `${s.type} in` }); events.push({ at: s.to, what: `${s.type} out` }); });
  events.sort((a, b) => a.at - b.at);
  // a join and a speaker cut on the same frame are one picture change
  const flashes = [];
  for (let i = 1; i < events.length; i++) { const gap = events[i].at - events[i - 1].at; if (gap > 0.02 && gap < 0.5) flashes.push(`${events[i - 1].what}@${events[i - 1].at.toFixed(2)} + ${events[i].what}@${events[i].at.toFixed(2)}`); }
  const shortShots = cuts.filter((c) => c.to - c.from < 1.2 && !covered((c.from + c.to) / 2)).map((c) => `${c.feed}@${c.from.toFixed(2)} (${(c.to - c.from).toFixed(2)}s)`);
  const dur = p.durationSec;
  const bad = glitches + flashes.length;
  console.log(`${bad ? "CHECK " : ""}${id}: ${dur.toFixed(1)}s, ${segs.length} segments, ${joins.length} joins (${jumps} visible jumps, ${glitches} glitches), ${cuts.length} shots (${(60 * (cuts.length - 1) / dur).toFixed(1)} cuts/min), ${inserts.length} inserts, ${flashes.length} flashes, ${shortShots.length} short shots`);
  lines.forEach((l) => console.log(l));
  flashes.forEach((d) => console.log(`  FLASH ${d}`));
  shortShots.forEach((s) => console.log(`  short shot ${s}`));
}
