// Read a Premiere Pro project (.prproj is gzipped XML) without Premiere:
//   node scripts/wp/prproj-timeline.js <project.prproj> [sequenceName]
//       every track item of the matching sequence(s): #ObjectID, track,
//       start -> end on the timeline, source in point, media file
//   node scripts/wp/prproj-timeline.js <project.prproj> --params <ObjectID>...
//       those items' effect params (Motion Position/Scale, Opacity, audio
//       Level with keyframes in dB)
// This is how the wp-final.ts constants were measured from WPEP67_1.prproj.
// Times are seconds (254016000000 ticks/s). Position is normalized to the
// frame (0.5:0.5 = centre); Scale is percent; audio Level is linear with
// 0.1778 = 0 dB, printed here as dB. A missing <Start> means 0.
const fs = require("fs");
const zlib = require("zlib");
const [file, ...rest] = process.argv.slice(2);
if (!file) throw new Error("usage: prproj-timeline.js <project.prproj> [sequenceName | --params id...]");
const buf = fs.readFileSync(file);
const x = (buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf).toString("utf8");
const TPS = 254016000000;
const byId = new Map(), byUid = new Map();
const open = /<([A-Za-z]+) (ObjectID|ObjectUID)="([^"]+)"[^>]*?(\/?)>/g;
let m;
while ((m = open.exec(x))) {
  if (m[4] === "/") continue;
  const tag = m[1], close = `</${tag}>`;
  const re = new RegExp(`<${tag}[ >]|</${tag}>`, "g"); re.lastIndex = open.lastIndex;
  let depth = 1, end = -1, t;
  while ((t = re.exec(x))) { if (t[0] === close) { if (--depth === 0) { end = t.index + close.length; break; } } else depth++; }
  if (end < 0) continue;
  (m[2] === "ObjectID" ? byId : byUid).set(m[3], { tag, body: x.slice(m.index, end) });
}
const ref = (body, name) => { const r = new RegExp(`<${name}[^>]*Object(U?)Ref="([^"]+)"`).exec(body); return r ? (r[1] ? byUid.get(r[2]) : byId.get(r[2])) : null; };
const val = (body, name) => { const r = new RegExp(`<${name}>([^<]*)</${name}>`).exec(body); return r ? r[1] : null; };
const sec = (t) => (t == null ? NaN : Number(t) / TPS);
const fmt = (s) => (isNaN(s) ? "?" : `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`);

if (rest[0] === "--params") {
  for (const id of rest.slice(1)) {
    const it = byId.get(id);
    if (!it) { console.log(`#${id}: not found`); continue; }
    console.log(`#${id} ${it.tag}`);
    const chain = ref(it.body, "Components");
    if (!chain) continue;
    for (const c of [...chain.body.matchAll(/<Component Index="\d+" ObjectRef="(\d+)"/g)].map((r) => byId.get(r[1])).filter(Boolean)) {
      console.log(`  ${val(c.body, "DisplayName") || val(c.body, "MatchName") || c.tag}`);
      for (const p of [...c.body.matchAll(/<Param Index="\d+" ObjectRef="(\d+)"/g)].map((r) => byId.get(r[1])).filter(Boolean)) {
        const name = val(p.body, "Name");
        if (!name) continue;
        const start = (val(p.body, "StartKeyframe") || val(p.body, "CurrentValue") || "").split(",")[1];
        const kf = val(p.body, "Keyframes");
        const asDb = (v) => `${(20 * Math.log10(Number(v) / 0.177827939391)).toFixed(1)} dB`;
        let line = `    ${name} = ${start}`;
        if (name === "Level" && start) line += ` (${asDb(start)})`;
        if (kf) line += "  keyframes: " + kf.split(";").filter(Boolean).map((k) => { const f = k.split(","); return `${sec(f[0]).toFixed(2)}s ${name === "Level" ? asDb(f[1]) : f[1]}`; }).join(" | ");
        console.log(line);
      }
    }
  }
  process.exit(0);
}

const seqFilter = rest[0];
for (const seq of [...byUid.values()].filter((o) => o.tag === "Sequence")) {
  const name = val(seq.body, "Name");
  if (seqFilter ? name !== seqFilter : false) continue;
  console.log(`\n### Sequence "${name}"`);
  if (!seqFilter) continue; // without a name, just list the sequences
  for (const g of [...seq.body.matchAll(/<Second ObjectRef="(\d+)"/g)].map((r) => byId.get(r[1])).filter(Boolean)) {
    [...g.body.matchAll(/<Track Index="\d+" ObjectURef="([^"]+)"/g)].map((r) => byUid.get(r[1])).filter(Boolean).forEach((tr, ti) => {
      for (const it of [...tr.body.matchAll(/<TrackItem Index="\d+" ObjectRef="(\d+)"/g)].map((r) => byId.get(r[1])).filter(Boolean)) {
        const start = sec(val(it.body, "Start") ?? 0), end = sec(val(it.body, "End"));
        let what = it.tag, inPt = NaN;
        const sub = ref(it.body, "SubClip");
        if (sub) {
          what = val(sub.body, "Name") || what;
          const clip = ref(sub.body, "Clip");
          if (clip) {
            inPt = sec(val(clip.body, "InPoint"));
            const media = ref((ref(clip.body, "Source") || { body: "" }).body, "Media");
            const p = media && (val(media.body, "ActualMediaFilePath") || val(media.body, "FilePath"));
            if (p) what = p.split("\\").pop();
          }
        }
        const id = (/ObjectID="(\d+)"/.exec(it.body) || [])[1];
        console.log(`#${id}\t${tr.tag.replace("ClipTrack", "")}${ti + 1}\t${fmt(start)} -> ${fmt(end)}\tin ${fmt(inPt)}\t${what}`);
      }
    });
  }
}
