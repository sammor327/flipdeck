// Winning Point feeds split two ways: the talent recordings (TALENT VODS) have
// the best video but unreliable audio (EP67: Cas's local file drops to digital
// silence, Blevins's is 640x360), while the vMix Call recordings
// (MultiCorder1-3) carry each person's clean, noise-gated mic on the program
// clock. This builds the one speaker-activity.json build-podcast-short needs:
// envelopes from the CALL mics, re-indexed onto each TALENT recording's clock,
// with the talent offsets, so shorts cut talent video but decide who is
// speaking from the call mics.
//
// Talent offsets come from correlating each talent recording's own audio with
// that person's call mic (log-compressed, normalized envelopes). Correlating
// talent against the PROGRAM mix gave wrong offsets on EP67 (r 0.04 for
// Blevins and Charmer); against the person's own mic the peak is sharp.
//
//   npx tsx scripts/wp/merge-activity.ts <calls.json> <talent.json> <out.json> name[=offsetOverride] ...
//
// calls.json / talent.json are speaker-activity.ts outputs (same program,
// call audio vs talent files). Prints the top lags per person: trust the
// winner only when it clearly beats the runner-up.
import { readFileSync, writeFileSync } from "fs";

type Activity = {
  windowMs: number;
  program: { envelope: number[] };
  feeds: Record<string, { offsetSec: number; envelope: number[] }>;
};

const [callsPath, talentPath, outPath, ...names] = process.argv.slice(2);
if (!callsPath || !talentPath || !outPath || !names.length)
  throw new Error("usage: merge-activity.ts <calls.json> <talent.json> <out.json> name[=offsetOverride] ...");
const calls: Activity = JSON.parse(readFileSync(callsPath, "utf8"));
const talent: Activity = JSON.parse(readFileSync(talentPath, "utf8"));
const win = calls.windowMs;
if (talent.windowMs !== win) throw new Error(`window mismatch: calls ${win} ms, talent ${talent.windowMs} ms`);
const out: Activity = { windowMs: win, program: calls.program, feeds: {} };

const norm = (e: number[]) => {
  const l = e.map((x) => Math.log10(x + 1e-4));
  const m = l.reduce((a, b) => a + b, 0) / l.length;
  const sd = Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length) || 1;
  return Float64Array.from(l, (x) => (x - m) / sd);
};

/** Best lags L (windows) maximizing mean a[i]*b[i+L] over the overlap. */
function bestLags(a: Float64Array, b: Float64Array, maxLagSec: number) {
  const maxLag = Math.round((maxLagSec * 1000) / win), res: { lag: number; r: number }[] = [];
  for (let L = -maxLag; L <= maxLag; L++) {
    const i0 = Math.max(0, -L), i1 = Math.min(a.length, b.length - L);
    if (i1 - i0 < 1000) continue;
    let s = 0;
    for (let i = i0; i < i1; i += 2) s += a[i] * b[i + L];
    res.push({ lag: L, r: s / ((i1 - i0) / 2) });
  }
  res.sort((x, y) => y.r - x.r);
  // keep distinct peaks: 5+ s apart, so the main peak's own shoulders (speech
  // rhythm puts echoes about 2 s either side) do not count as rivals
  const peaks: typeof res = [];
  for (const p of res) { if (peaks.every((q) => Math.abs(q.lag - p.lag) * win > 5000)) peaks.push(p); if (peaks.length === 3) break; }
  return peaks;
}

for (const arg of names) {
  const [name, override] = arg.split("=");
  const c = calls.feeds[name], t = talent.feeds[name];
  if (!c || !t) throw new Error(`feed ${name} missing (calls: ${!!c}, talent: ${!!t})`);
  let ot: number;
  if (override !== undefined) ot = Number(override);
  else {
    const peaks = bestLags(norm(t.envelope), norm(c.envelope), 600);
    peaks.forEach((p, k) => console.log(`${name}: ${k ? "  alt" : "best"} talent offset ${(c.offsetSec + (p.lag * win) / 1000).toFixed(2)} s (r ${p.r.toFixed(3)})`));
    if (peaks[0].r < 0.5 || (peaks.length > 1 && peaks[1].r > peaks[0].r * 0.8)) console.log(`${name}: WARNING the best lag barely beats the runner-up; check it by eye and pass ${name}=<offset>`);
    ot = c.offsetSec + (peaks[0].lag * win) / 1000;
  }
  const shift = Math.round(((ot - c.offsetSec) * 1000) / win);
  // The call mics sit at very different levels (EP67 speech p95: blevins
  // 0.026, charmer 0.018, cas 0.170), and build-podcast-short gates at an
  // absolute 0.02 then takes the loudest feed, so normalize each mic's p95 to
  // a common 0.15 first, or the hottest mic wins every overlap.
  const sorted = [...c.envelope].sort((x, y) => x - y);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] || 1;
  const gain = 0.15 / p95;
  const env = new Array<number>(t.envelope.length);
  for (let i = 0; i < env.length; i++) {
    const j = i + shift;
    env[i] = j >= 0 && j < c.envelope.length ? Math.round(c.envelope[j] * gain * 10000) / 10000 : 0;
  }
  out.feeds[name] = { offsetSec: ot, envelope: env };
  console.log(`${name}: talent offset ${ot.toFixed(2)} s, call offset ${c.offsetSec.toFixed(2)} s, mic gain x${gain.toFixed(2)}`);
}
writeFileSync(outPath, JSON.stringify(out));
console.log(`wrote ${outPath}`);
