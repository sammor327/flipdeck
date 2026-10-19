"""Resolve loose player handles to Rift Registry player ids.

    py -3 -I .claude/skills/hero-social-card/scripts/find_players.py "Prismat" "Collin Kaiser" "Rossum"

For every query (case-insensitive substring of the gamertag or the real name)
prints each candidate id with its tag, real name, headshot flag, Regional
Qualifier event count, best RQ finish and every tag it has played under, then
flags candidates that share a real name or a byte-identical headshot file with
another candidate: the two signals that a player holds more than one id.

Reads the sibling checkout (../riftregistry/Working Files/data, or
RIFT_REGISTRY_LOCAL). No dependencies beyond the standard library.
"""
import difflib
import glob
import hashlib
import json
import os
import sys
import unicodedata

DATA = os.environ.get("RIFT_REGISTRY_LOCAL") or os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "..", "riftregistry", "Working Files", "data"
)
DATA = os.path.abspath(DATA)


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    return "".join(ch for ch in s.lower() if ch.isalnum())


def load():
    players = json.load(open(os.path.join(DATA, "players.json"), encoding="utf-8"))
    by_pid = {}
    for f in sorted(glob.glob(os.path.join(DATA, "events", "*.json"))):
        if os.path.basename(f).startswith("_"):
            continue
        doc = json.load(open(f, encoding="utf-8"))
        ev = doc["event"]["id"]
        for r in doc.get("results", {}).get("rows", []) or []:
            by_pid.setdefault(r["player_id"], []).append((ev, r))
    return players, by_pid


def headshot_hash(p):
    url = p.get("headshotTall") or ""
    if not p.get("hasHeadshot") or "default-tall" in url:
        return None
    path = os.path.join(DATA, "headshots", "tall", os.path.basename(url))
    if not os.path.isfile(path):
        return None
    return hashlib.sha256(open(path, "rb").read()).hexdigest()[:16]


def describe(p, by_pid):
    rows = by_pid.get(p["playerId"], [])
    rq = [(ev, r) for ev, r in rows if ev.upper().startswith(("RQ-", "RO-", "RC-"))]
    ranks = [r["rank"] for _, r in rq if r.get("rank")]
    tags = sorted({(r.get("tag") or "").strip() for _, r in rows if r.get("tag")})
    return {
        "id": p["playerId"],
        "tag": p.get("gamertag") or "",
        "name": f'{p.get("firstName", "")} {p.get("lastName", "")}'.strip(),
        "headshot": bool(p.get("hasHeadshot")) and "default-tall" not in (p.get("headshotTall") or ""),
        "hash": headshot_hash(p),
        "rq": len(rq),
        "all": len(rows),
        "best": min(ranks) if ranks else None,
        "tags": tags,
        "events": sorted({ev for ev, _ in rq}),
    }


def main(queries):
    if not queries:
        print(__doc__)
        return 2
    if not os.path.isdir(DATA):
        print(f"Rift Registry data not found at {DATA}; set RIFT_REGISTRY_LOCAL", file=sys.stderr)
        return 1
    players, by_pid = load()
    for q in queries:
        key = norm(q)
        hits = [
            p
            for p in players
            if key and (key in norm(p.get("gamertag")) or key in norm(f'{p.get("firstName", "")} {p.get("lastName", "")}'))
        ]
        # The id with the career is almost always the one the user means.
        cands = sorted((describe(p, by_pid) for p in hits), key=lambda c: (-c["rq"], -c["all"]))
        print(f"\n== {q}: {len(cands)} candidate(s)")
        if not cands:
            # A misspelling ("Rossum" for AwesumRosum): offer the nearest tags
            # with a career, so the caller can rerun with the right spelling.
            # Score every tag with a career by the best-matching window of
            # about the query's length, so "rossum" finds the "rosum" inside
            # "awesumrosum" instead of only whole-tag lookalikes.
            scored = []
            for p in players:
                tag = norm(p.get("gamertag"))
                if not tag or not by_pid.get(p["playerId"]):
                    continue
                best = 0.0
                for width in (len(key) - 1, len(key), len(key) + 1):
                    if width < 3:
                        continue
                    for i in range(0, max(1, len(tag) - width + 1)):
                        r = difflib.SequenceMatcher(None, key, tag[i : i + width]).ratio()
                        if r > best:
                            best = r
                if best >= 0.8:
                    scored.append((best, p))
            scored.sort(key=lambda t: (-t[0], -len(by_pid.get(t[1]["playerId"], []))))
            for score, p in scored[:6]:
                c = describe(p, by_pid)
                print(
                    f'   did you mean  id={c["id"]:<10} tag="{c["tag"]}"  name="{c["name"]}"'
                    f'  RQ={c["rq"]} bestRQ={c["best"] or "-"}  (match {score:.2f})'
                )
        for c in cands[:12]:
            best = f'{c["best"]}' if c["best"] else "-"
            print(
                f'   id={c["id"]:<10} tag="{c["tag"]}"  name="{c["name"]}"  headshot={"yes" if c["headshot"] else "NO "}'
                f'  RQ={c["rq"]:<2} all={c["all"]:<2} bestRQ={best:<5} tags={c["tags"][:4]}'
            )
        # Duplicate-id signals: for every candidate with a career, look across
        # the WHOLE player list (not just this query's hits) for ids sharing
        # the real name or the headshot file. A "Ghosterdriver" query would
        # otherwise never see a second id filed under "Matthias Hupp".
        reported = set()
        for c in cands:
            if not c["rq"] or not c["name"]:
                continue
            name_key = norm(c["name"])
            twins = []
            for p in players:
                if p["playerId"] == c["id"]:
                    continue
                # A short real name ("Fu Yu") needs the tag to agree too, or
                # every Li and Kim in the field would pair up.
                other_name = norm(f'{p.get("firstName", "")} {p.get("lastName", "")}')
                same_tag = norm(p.get("gamertag")) == norm(c["tag"]) and bool(c["tag"])
                same_name = other_name == name_key and (len(name_key) > 5 or same_tag)
                same_hash = c["hash"] is not None and headshot_hash(p) == c["hash"]
                if same_name or same_hash:
                    twins.append((p, same_name, same_hash))
            for p, same_name, same_hash in twins:
                pair = tuple(sorted((c["id"], p["playerId"])))
                if pair in reported:
                    continue
                reported.add(pair)
                t = describe(p, by_pid)
                why = " + ".join(w for w, on in (("same real name", same_name), ("IDENTICAL headshot file", same_hash)) if on)
                print(
                    f'   ! {c["id"]} ({c["tag"]}) and {t["id"]} ({t["tag"] or t["name"]}): {why}; '
                    f'other id has RQ={t["rq"]} all={t["all"]} tags={t["tags"][:4]}'
                )
                # A played row on both sides at one event means two people; a
                # no-show on one side means one person registered twice.
                both = sorted(set(c["events"]) & set(t["events"]))
                if both:
                    print(f"     shared events: {both}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
