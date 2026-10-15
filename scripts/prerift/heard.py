import json, sys
rc = json.load(open("recheck.json", encoding="utf-8"))
for a in map(float, sys.argv[1:]):
    print(f"{a:7.1f}:", "".join(w["w"] for w in rc if a - 3 <= w["s"] <= a + 4))
