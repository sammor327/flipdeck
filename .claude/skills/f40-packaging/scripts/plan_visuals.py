"""Decide when the first slice shows the vMix program feed and when it cuts back to the big
rounded cam with floating cards, from the program scan, the aligned words and the cut list.

Usage: py -3.14 plan_visuals.py <scan.npz> <aligned.json> <cuts.json> <slice.json> <cards.json> <out plan.json>

Sam's card rules (2026-10-18), on top of the rhythm measured on the Mordekaiser edit:
  1. While Cas explains a card, that card stays on screen until he is done with it (the next card he
     names, a section change, or EXPLAIN_MAX). When an explanation runs past LONG_EXPLAIN and the
     program feed shows that card, cut from the host to the full-screen program for the rest of it.
  2. Use the full-screen program to show cards whenever it shows them: always while Sam has a card
     highlighted on the MAIN / MAYBE BOARD plate (the hovering pop-up, the rest of the board dims),
     and while a card graphic (legend and champions, battlefields, a maybe board spread) is up.
  3. Fly-ins go on the left; the right is used only while the left is taken.
  4. No fly-in for a card Cas named less than REFLY_GAP seconds ago (slice clock).
  5. A fly-in stays up at least CARD_HOLD seconds (slice clock). Exceptions: the program comes up, a
     third card needs a side, the title card, a big cut, the end of the show.
  6. When Sam highlights the card on the decklist plate, never a fly-in: stay on the decklist and show
     the highlighted card. An explanation that has a highlight in it and starts with the plate up goes
     to the program from the card's name, not only from the moment the highlight appears.
Other program bursts: a new scene (cam -> graphic, the plate arriving, a new graphic) shows for
SHOW_NEW, a new strengths/weaknesses bullet for SHOW_TEXT once the cam has had MIN_CAM_TEXT.

Program states per second (Output 1 keyframes vs Output 2, which is the clean 1BOX cam):
  CAM    out1 ~= out2 (the 1BOX shot), or a moving full-cam shot (motion on the right half)
  TEXT   motion only in the small left cam box, static right half (strengths/weaknesses bullets)
  GFX    static frame unlike out2: legend/champion cards, battlefields, MAIN/MAYBE BOARD plate
  highlight  the plate with a card popped up: the card grid dims below HIGHLIGHT_DIM of its clean level
cards.json: {"<printId>": {"name": "Card, Title", "aliases": ["token seq", ...], "notAfter": ["of", ...]}}
"""
import json, re, sys
from collections import Counter
import numpy as np

SCAN, ALIGNED, CUTS, CFG, CARDS, OUT = sys.argv[1:7]
SHOW_NEW, SHOW_TEXT = 9.0, 6.0
MIN_CAM, MIN_CAM_TEXT = 16.0, 10.0  # big-cam time owed before a graphic swap / a new bullet may show again
MIN_SHOW, MERGE_GAP = 2.5, 3.0
CARD_HOLD = 10.0         # rule 5: slice seconds a fly-in stays up
CARD_MIN = 2.5           # a fly-in clipped below this (slice seconds) is dropped
CARD_LEAD = 0.25
FLY_SKIP = 5.0           # no fly-in when the program takes over within this many slice seconds (it shows the card)
SIDE_MIN = 4.0           # a third card only takes a side from a card that has been up this long
EXPLAIN_MAX = 20.0       # rule 1: an explanation with no new card name ends after this (slice seconds)
LONG_EXPLAIN = 10.0      # rule 1: past this, cut to the program if it shows the card
REFLY_GAP = 90.0         # rule 4: slice seconds since the card was last named
HIGHLIGHT_DIM = 0.8      # rule 2: grid brightness under this share of the plate's clean level = a card pops up

d = np.load(SCAN)
o1, o2 = d["out1"].astype(np.int16), d["out2"].astype(np.int16)
n = min(len(o1), len(o2))
cfg = json.load(open(CFG, encoding="utf-8"))
cuts = json.load(open(CUTS, encoding="utf-8"))
cards = json.load(open(CARDS, encoding="utf-8"))
words = [w for s in json.load(open(ALIGNED, encoding="utf-8"))["segments"] for w in s["words"]]
show0, show1 = cfg["showStart"], cfg["showEnd"]


def regional_change(t, x0, x1, y0, y1):
    if t == 0:
        return 0.0
    return (np.abs(o1[t, y0:y1, x0:x1] - o1[t - 1, y0:y1, x0:x1]).max(axis=2) > 30).mean() * 100


d12 = np.abs(o1[:n] - o2[:n]).mean(axis=(1, 2, 3))
chL = np.array([regional_change(t, 0, 60, 0, 90) for t in range(n)])
chR = np.array([regional_change(t, 80, 160, 0, 70) for t in range(n)])
chA = np.array([regional_change(t, 0, 160, 0, 90) for t in range(n)])


def med(a, t, r=1):
    return float(np.median(a[max(0, t - r):t + r + 1]))


# the MAIN / MAYBE BOARD plate carries a bright green FIRST 40 bar along the bottom
bar = o1[:n, 76:86, 58:130, :].mean(axis=(1, 2))
plate = (bar[:, 1] > 170) & (bar[:, 0] < 140) & (bar[:, 2] < 120)
# a highlighted card dims the rest of the grid (K'Sante: main board 87 clean vs ~50 highlighted, maybe
# board 56 vs 30-36); the clean level is the brightest second of that plate run
grid = o1[:n, 3:74, 55:158].mean(axis=(1, 2, 3))
highlight = np.zeros(n, bool)
t = 0
while t < n:
    if plate[t]:
        j = t
        while j < n and plate[j]:
            j += 1
        highlight[t:j] = grid[t:j] < HIGHLIGHT_DIM * grid[t:j].max()
        t = j
    else:
        t += 1

state = []
for t in range(n):
    if d12[t] < 12:
        s = "CAM"
    elif med(chR, t) > 1.0 and chA[t] < 40:
        s = "CAM"          # a moving full-cam shot (the cold open), or a stinger frame when chA is huge
    elif med(chL, t) > 1.5 and med(chR, t) < 0.3:
        s = "TEXT"
    else:
        s = "GFX"
    state.append(s)
# a state has to hold for 3 s to count: pop-up animations on the plate look like cam motion for a second
runs = []
for t, s_ in enumerate(state):
    if runs and runs[-1][0] == s_:
        runs[-1][2] = t
    else:
        runs.append([s_, t, t])
for k in range(1, len(runs)):
    if runs[k][2] - runs[k][1] + 1 < 3:
        runs[k][0] = runs[k - 1][0]
for s_, a_, b_ in runs:
    for t in range(a_, b_ + 1):
        state[t] = s_
# stingers: a burst of full-frame change between two states; give them to the program
for t in range(1, n):
    if chA[t] > 60 and med(chR, t) > 20:
        state[t] = "STINGER"


def st(t):
    return state[min(n - 1, max(0, int(t)))]


def shows_card(t):
    """Rule 2: the program shows the discussed card: a highlighted card on the plate, or a card graphic."""
    u = min(n - 1, max(0, int(t)))
    return st(t) == "GFX" and (highlight[u] or not plate[u])


# kept source spans (seconds) so the plan never reasons about cut material, and the slice clock
keeps = [(a / 60, b / 60) for a, b in cuts["keeps"]]
kstart = np.cumsum([0.0] + [y - x for x, y in keeps])


def kept(t):
    return any(a <= t < b for a, b in keeps)


def kt(src):
    """Slice seconds at a source time (a cut maps to the next kept frame)."""
    for k, (x, y) in enumerate(keeps):
        if src < x:
            return kstart[k]
        if src < y:
            return kstart[k] + src - x
    return kstart[-1]


def src_at(k_sec):
    """Source time at a slice time."""
    for k, (x, y) in enumerate(keeps):
        if k_sec < kstart[k + 1]:
            return x + k_sec - kstart[k]
    return keeps[-1][1]


def next_keep(t):
    return next((a for a, _ in keeps if a > t), None)


def kept_len(a, b):
    return sum(max(0, min(b, y) - max(a, x)) for x, y in keeps)


# ---- card mentions
def norm(s):
    return re.sub(r"[^a-z0-9']", "", s.lower().replace("’", "'"))


toks = [norm(w["w"]) for w in words]
alias = []
for cid, c in cards.items():
    for a in c["aliases"]:
        alias.append((a.split(), cid))
alias.sort(key=lambda x: -len(x[0]))
mentions, i = [], 0
while i < len(toks):
    hit = None
    for seq, cid in alias:
        if toks[i:i + len(seq)] == seq:
            if i and toks[i - 1] in cards[cid].get("notAfter", []):
                continue
            hit = (seq, cid)
            break
    if hit:
        t = words[i]["as"]
        if show0 <= t < show1 and kept(t):
            mentions.append((t, hit[1]))
        i += len(hit[0])
    else:
        i += 1

# rule 1: a card's explanation runs from its name to the next different card named, the next section
# marker, the title card or show end, and never longer than EXPLAIN_MAX on the slice clock
stops = sorted([m["src"] for m in cfg.get("markers", [])] + [show1] + ([cfg["titleAfter"]] if cfg.get("titleAfter") else []))
spans = []  # [src_start, src_end, cid]
for k, (t, cid) in enumerate(mentions):
    if spans and spans[-1][2] == cid and t <= spans[-1][1] + 0.5:
        continue  # the same card again inside its own explanation
    nxt = next((t2 for t2, c2 in mentions[k + 1:] if c2 != cid), show1)
    end = min([nxt, src_at(kt(t) + EXPLAIN_MAX)] + [s for s in stops if s > t + 0.5])
    spans.append([t, end, cid])

# ---- program shows
events = []  # (t, kind)
prev = None
for t in range(int(show0), min(n, int(show1) + 1)):
    s = state[t]
    if s in ("GFX", "STINGER") and prev not in ("GFX", "STINGER"):
        events.append((t - 0.5, "scene"))
    elif s == "GFX" and prev == "GFX" and plate[t] != plate[t - 1]:
        events.append((t - 0.5, "scene"))  # the plate arrives or leaves
    elif s == "GFX" and prev == "GFX" and chA[t] > 25 and not (highlight[t] or highlight[t - 1]):
        events.append((t - 0.5, "swap"))   # one card graphic swapped for another (a highlight is handled below)
    elif s == "TEXT" and (prev != "TEXT" or chR[t] > 0.6):
        events.append((t - 0.5, "text"))
    prev = s

# A scene that changed inside a cut first reaches the screen at the next keep (K'Sante, 2026-10-17: the
# legend graphic came up during the wait after the cold open). Move it to that keep's start while the
# graphic is still up.
placed = []
for t, k in events:
    if not kept(t):
        ks = next_keep(t)
        if ks is None or ks - t > 30 or st(ks + 0.5) not in ("GFX", "TEXT"):
            continue
        t = ks + 0.05
    placed.append((t, k))

shows, last_end = [], -1e9
for t, k in placed:
    # a new scene always shows; a swap or a new bullet only once the big cam has had its turn
    # (dropping the swap limit ran K'Sante at 55% program)
    if k != "scene" and t - last_end < (MIN_CAM_TEXT if k == "text" else MIN_CAM):
        continue
    end = t + (SHOW_TEXT if k == "text" else SHOW_NEW)
    shows.append([t, end])
    last_end = end
# rule 2: every highlighted-card stretch on the plate goes full screen
t = int(show0)
while t < min(n, int(show1) + 1):
    if highlight[t] and st(t) == "GFX":
        j = t
        while j < n and highlight[j] and st(j) == "GFX":
            j += 1
        shows.append([t - 0.5, j - 0.5])
        t = j
    else:
        t += 1


def highlighted_in(a, b):
    """Rule 6: a kept moment in [a, b] where Sam has a card highlighted on the decklist plate."""
    return any(highlight[min(n - 1, int(x))] and st(x) == "GFX" for x in np.arange(a, b, 0.5) if kept(x))


# rule 6: an explanation with a highlight in it stays on the decklist from the card's name when the
# plate is already up then, so it never opens on a fly-in that the highlight then cuts off
for a, b, cid in spans:
    if plate[min(n - 1, int(a))] and st(a) == "GFX" and highlighted_in(a, b):
        shows.append([a - CARD_LEAD, b])
# rule 1: an explanation that runs past LONG_EXPLAIN cuts from the host to the program for the rest of
# it, once the program shows the card. A short one stays on the host with the card flown in, even while
# a card graphic sits on the program (a first pass that put every explanation over a card graphic on
# the program ran K'Sante at 71% program)
for a, b, cid in spans:
    c0 = src_at(kt(a) + LONG_EXPLAIN)
    u = next((x for x in np.arange(c0, b, 0.5) if kept(x) and shows_card(x)), None)
    if u is not None and kept_len(float(u), b) >= MIN_SHOW:
        shows.append([float(u), b])
# never keep the program up once it has gone back to a cam shot (or a text scene for a card show)
clipped = []
for a, b in shows:
    end = b
    for u in range(int(a) + 1, int(b) + 1):
        if u < n and state[u] == "CAM":
            end = u - 0.5
            break
    if end - a >= 1.0:
        clipped.append([a, end])
merged = []
for a, b in sorted(clipped):
    if merged and a - merged[-1][1] < MERGE_GAP:
        merged[-1][1] = max(merged[-1][1], b)
    else:
        merged.append([a, b])


# snap edges to the nearest gap between words (within 0.8 s) so the switch lands between words
gaps = [(words[i]["ae"] + words[i + 1]["as"]) / 2 for i in range(len(words) - 1)
        if words[i + 1]["as"] - words[i]["ae"] > 0.06]
gaps = np.array(gaps)


def snap(t):
    if not len(gaps):
        return t
    j = int(np.argmin(np.abs(gaps - t)))
    return float(gaps[j]) if abs(gaps[j] - t) < 0.8 else t


program = []
for a, b in merged:
    a, b = snap(a), snap(b)
    if kept_len(a, b) >= MIN_SHOW:
        program.append([round(a, 3), round(b, 3)])


def on_program(t):
    return any(a <= t < b for a, b in program)


# ---- card fly-ins, only while the big cam is up
fly, skipped_recent, skipped_soon, skipped_highlight, last_named = [], 0, 0, 0, {}
span_end = {(a, cid): b for a, b, cid in spans}
for t, cid in mentions:
    since = kt(t) - last_named.get(cid, -1e9)
    last_named[cid] = kt(t)
    if on_program(t):
        continue
    live = [f for f in fly if f["id"] == cid and f["src_out"] > t - 0.5]
    if live:  # said again while it is up: keep it up through this explanation too
        f = live[-1]
        e = span_end.get((t, cid), t)
        f["src_out"] = max(f["src_out"], min(e, f["cap"]))
        continue
    start = max(show0, t - CARD_LEAD)
    expl_end = span_end.get((t, cid), t)
    end = max(expl_end, src_at(kt(start) + CARD_HOLD))           # rules 1 + 5
    if highlighted_in(start, end):  # rule 6: the decklist shows the highlighted card instead
        skipped_highlight += 1
        continue
    if since < REFLY_GAP:  # rule 4
        skipped_recent += 1
        continue
    cap = show1
    for a, b in program:                                           # the program takes over
        if a > start:
            cap = min(cap, a)
            break
    if cap < show1 and kept_len(start, cap) < FLY_SKIP:            # ... so soon that it shows the card instead
        skipped_soon += 1
        continue
    if cfg.get("titleAfter") and start < cfg["titleAfter"]:        # never across the title card
        cap = min(cap, cfg["titleAfter"])
    for k_, (x, y) in enumerate(keeps):                            # or a big cut (over 2 s removed)
        if x <= start < y and k_ + 1 < len(keeps) and keeps[k_ + 1][0] - y > 2.0:
            cap = min(cap, y)
    end = min(end, cap)
    # rule 3: left first, right only while the left is taken; a third card takes the side of the card
    # that has been up longest, once it has had SIDE_MIN
    busy = {s_: [f for f in fly if f["side"] == s_ and f["src_out"] > start] for s_ in "LR"}
    if not busy["L"]:
        side = "L"
    elif not busy["R"]:
        side = "R"
    else:
        oldest = min((f for s_ in "LR" for f in busy[s_]), key=lambda f: f["src_in"])
        if kept_len(oldest["src_in"], start) < SIDE_MIN:
            continue
        side = oldest["side"]
        oldest["src_out"] = start
    fly.append({"id": cid, "name": cards[cid]["name"], "side": side, "src_in": round(start, 3),
                "src_out": round(end, 3), "cap": cap})
fly = [f for f in fly if kept_len(f["src_in"], f["src_out"]) >= CARD_MIN]
for f in fly:
    f.pop("cap", None)
    f["src_out"] = round(f["src_out"], 3)

plan = {
    "title": {"after_src": cfg["titleAfter"], "sec": cfg["titleSec"]} if cfg.get("titleAfter") else None,
    "program": program,
    "cards": fly,
    "markers": cfg.get("markers", []) + [{"src": f[0], "name": "CHECK", "comment": f[1]} for f in cfg.get("flags", [])],
    "music": cfg.get("music"),
    "states": "".join({"CAM": "c", "TEXT": "t", "GFX": "G", "STINGER": "S"}[s] for s in state),
    "highlight": "".join("h" if h else "." for h in highlight),
}
json.dump(plan, open(OUT, "w", encoding="utf-8"), indent=1)
tot = sum(kept_len(a, b) for a, b in program)
ktot = kstart[-1]
durs = sorted(kept_len(f["src_in"], f["src_out"]) for f in fly)
sides = Counter(f["side"] for f in fly)
print(f"program shown {tot:.0f}s of {ktot:.0f}s kept ({tot / ktot * 100:.0f}%), {len(program)} shows "
      f"({int(highlight.sum())} s of plate highlight); {len(mentions)} card mentions in {len(spans)} explanations -> "
      f"{len(fly)} fly-ins (L {sides['L']}, R {sides['R']}; median {durs[len(durs) // 2] if durs else 0:.1f}s, "
      f"{sum(1 for x in durs if x < CARD_HOLD - 0.05)} under {CARD_HOLD:.0f}s; {skipped_recent} skipped as named <{REFLY_GAP:.0f}s ago, {skipped_soon} as the program takes over within {FLY_SKIP:.0f}s, {skipped_highlight} as the card is highlighted on the decklist)")
