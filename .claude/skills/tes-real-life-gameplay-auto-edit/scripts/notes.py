"""Write the NOTES for a cut: the timeline on the output clock (slate + segments), every segment's source time,
angle, focus and note, the fly-ins and score calls it contains, and the highlights to watch first.

Usage: py -3.14 notes.py <cut.json> <out.md> [--title "..."] [--extra finishing.md]
The cut json may carry "highlights": {"<source in seconds>": "why this stretch is worth showing"}; a highlight is
listed when a segment starts at that source time.
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cutlib as C
import overlay as ov


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cut"); ap.add_argument("out")
    ap.add_argument("--title", default="")
    ap.add_argument("--extra", default="", help="a markdown file appended verbatim (the finishing-pass notes)")
    A = ap.parse_args()
    cut = C.load_cut(A.cut)
    game = ov.Game(os.path.join(os.path.dirname(os.path.abspath(A.cut)), cut.get("game", "game.json")))
    highlights = {float(k): v for k, v in cut.get("highlights", {}).items()}
    pos = cut["slate"]["seconds"] if cut.get("slate") else 0.0
    rows = []
    for s in cut["segs"]:
        s = dict(s); s["t0"] = pos; pos += s["dur"]; rows.append(s)
    total = pos
    first, last = rows[0]["a"], rows[-1]["b"]
    L = [f"# {A.title or cut.get('name')}\n",
         f"Length {C.mmss(total)} from {len(rows)} segments (source {C.mmss(first)} to {C.mmss(last)}). Everything below is on this cut's clock; "
         f"the source column is the cam clock the stems and the Premiere XML share.\n"]
    hl = [(s, highlights[s["a"]]) for s in rows if s["a"] in highlights]
    if hl:
        L.append("## Watch these first\n")
        for s, why in hl:
            L.append(f"- **{C.mmss(s['t0'])}** (source {C.mmss(s['a'])}, {C.ANGLES[s['angle']]['label']}): {why}")
        L.append("")
    L.append("## Timeline\n")
    L.append("| cut | source | angle | audio | what happens | overlay events |")
    L.append("|---|---|---|---|---|---|")
    for s in rows:
        evs = []
        for e in game.events:
            if s["a"] <= e["t"] < s["b"]:
                if e["type"] == "play" and e.get("flyin"):
                    evs.append(f"fly-in {e.get('name')}")
                elif e["type"] == "score":
                    evs.append(f"{game.teams[e['team']]['short']} +{e['points']}")
                elif e["type"] == "bf" and e.get("name"):
                    evs.append(f"battlefield -> {e['name']}")
                elif e["type"] == "legend":
                    evs.append("legend update")
        mode = {"top": "overhead + SS sidebar", "faces": "overhead + SS sidebar, live faces", "cam": "score bug"}[s["mode"]]
        L.append(f"| {C.mmss(s['t0'])} | {C.mmss_f(s['a'])}-{C.mmss_f(s['b'])} | {C.ANGLES[s['angle']]['label']} ({mode}) | {s['focus']} | {s['note']} | {', '.join(dict.fromkeys(evs))} |")
    L.append("")
    teams = list(C.TEAMS)
    L.append(f"Audio focus: {teams[0]} = {C.TEAMS[teams[0]]['name']} at 0 dB and the other team at -9 dB (a cut's own `levels` may go further), "
             f"{teams[1] if len(teams) > 1 else ''} the mirror, all = everyone at 0 dB, host = the host up and the players at -4.4 dB, "
             f"table = players at -1.4 dB. The host mic is in every mix.\n")
    if A.extra and os.path.exists(A.extra):
        L.append("")
        L.append(open(A.extra, encoding="utf-8").read())
    open(A.out, "w", encoding="utf-8").write("\n".join(L))
    print(A.out, C.mmss(total), len(hl), "highlights")


if __name__ == "__main__":
    main()
