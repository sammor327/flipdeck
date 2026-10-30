// Compare Rift Registry's card list with the card list published for
// Sideways Studio's Check for new sets, and with the set names the app knows.
//
//   node new_set_check.mjs [--ss <Sideways checkout>] [--json]
//
// Prints: cards per set on Rift Registry, cards on GitHub, the cards GitHub
// lacks (by set), and set codes the app has no name for (server/carddb.js
// SET_LABELS). Exit 0 always; read the lines. Node built-ins only.
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const at = (flag, def) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : def; };
const SS = at('--ss', 'C:/Users/sammo/source/repos/sammor327/sidewaysstudio/ss-cardchannel');
const RR = 'https://riftregistry.com/data/cards.json';
const GH = 'https://github.com/sammor327/sideways-studio/releases/download/data/cardlist.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const plain = (id) => typeof id === 'string' && /^[A-Za-z]{2,5}-[A-Za-z]?\d{1,4}$/.test(id);
const setOf = (id) => String(id).split('-')[0].toUpperCase();

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers, redirect: 'follow' });
  const text = await res.text();
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  if (/^\s*</.test(text)) throw new Error(`${url} answered with a web page (this PC is not the one Rift Registry lets in?)`);
  return JSON.parse(text);
}

const out = { rr: null, gh: null, missing: {}, unknownSets: [], errors: [] };

let rrIds = [];
try {
  const list = await getJson(RR, { 'user-agent': UA, referer: 'https://riftregistry.com/' });
  rrIds = list.map((c) => c && c.cardId).filter(plain);
  const sets = {};
  for (const id of rrIds) sets[setOf(id)] = (sets[setOf(id)] || 0) + 1;
  out.rr = { cards: rrIds.length, sets };
} catch (err) {
  out.errors.push(`Rift Registry: ${err.message}`);
}

let ghIds = [];
try {
  const m = await getJson(GH);
  ghIds = (m.ids || []).filter(plain);
  out.gh = { id: m.id, built: m.built, cards: m.cards, plain: ghIds.length, size: m.size };
} catch (err) {
  out.errors.push(`GitHub card list: ${err.message}`);
}

const have = new Set(ghIds);
for (const id of rrIds) if (!have.has(id)) (out.missing[setOf(id)] ||= []).push(id);

try {
  const src = await readFile(path.join(SS, 'server', 'carddb.js'), 'utf8');
  const block = /SET_LABELS\s*=\s*\{([\s\S]*?)\}/.exec(src);
  const known = new Set(block ? [...block[1].matchAll(/([A-Z]{2,5})\s*:/g)].map((m) => m[1]) : []);
  out.unknownSets = Object.keys((out.rr && out.rr.sets) || {}).filter((s) => !known.has(s));
} catch (err) {
  out.errors.push(`SET_LABELS: ${err.message}`);
}

if (args.includes('--json')) {
  console.log(JSON.stringify(out, null, 2));
} else {
  if (out.rr) console.log(`Rift Registry: ${out.rr.cards} cards. ${Object.entries(out.rr.sets).map(([s, n]) => `${s} ${n}`).join(', ')}`);
  if (out.gh) console.log(`GitHub card list: ${out.gh.plain} cards (${out.gh.cards} with alternates), pack ${out.gh.id}, published ${out.gh.built}`);
  const miss = Object.entries(out.missing);
  if (out.rr && out.gh) {
    console.log(miss.length
      ? `Not on GitHub yet: ${miss.map(([s, ids]) => `${s} ${ids.length} (${ids.slice(0, 3).join(', ')}${ids.length > 3 ? ', ...' : ''})`).join('; ')}`
      : 'Not on GitHub yet: none. The published card list has every card on Rift Registry.');
  }
  console.log(out.unknownSets.length
    ? `Set codes the app has no name for: ${out.unknownSets.join(', ')} (add them to SET_LABELS in server/carddb.js and release)`
    : 'Set codes the app has no name for: none');
  for (const e of out.errors) console.log(`PROBLEM: ${e}`);
}
