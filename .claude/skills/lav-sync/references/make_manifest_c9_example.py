"""Write manifest_g2.json / manifest_g1.json: which recorder chunks belong to which lav and table."""
import json, os, sys

S = os.path.dirname(os.path.abspath(__file__))
G2 = ("G:/Shared drives/TES-CONTENT/Live Streams + Events/2026/2026-09 Riftbound RQ Los Angeles/Footage/"
      "C9 Aram - Game 2 (Nack, Yamato, Cas, Kangas, Prismat)/C9 Game 2 Audio Sources (Cleaned)")
L1 = G2 + "/LAV1 - Cas Mic\uf028"          # the folder name ends in a trailing space, stored as U+F028
L2, L3, L4 = G2 + "/LAV2 - Pastry Mic", G2 + "/LAV3 - Nack Mic", G2 + "/LAV4 - Prismat Mic"


def p(base, folder, names):
    return [f"{base}/{folder}/20260923_{n}_32Float.wav" for n in names]


g2 = {"ref": f"{S}/g2_cam.wav", "table": "Game 2 - Yamato table (photo): Cas hosting, Nack, Yamato, Kangas, Prismat", "lavs": {
    "Yamato": {"recorder": "LAV1", "groups": [p(L1, "Yamato", ["0038_0010"]),
                                             p(L1, "Yamato", ["0141_0011", "0211_0012", "0241_0013", "0311_0014"])],
               "group_labels": ["Yamato - soundcheck at recorder 00-38 (not on cam)", "Yamato"]},
    "Kangas": {"recorder": "LAV2", "groups": [p(L2, "Kangas", ["0141_0009", "0211_0010", "0241_0011", "0311_0012"])]},
    "Nack": {"recorder": "LAV3", "groups": [p(L3, "Nack Game 1", ["0141_0052", "0211_0053", "0241_0054", "0311_0055"])]},
    "Prismat": {"recorder": "LAV4", "groups": [p(L4, "Prismat 1", ["0141_0018", "0211_0019", "0241_0020", "0311_0021"])]},
}}
g1 = {"ref": f"{S}/g1_cam.wav", "table": "Game 1 - Pastry table: Cas, Pastry, Nack, Prismat (Kangas hosting)", "lavs": {
    "Cas": {"recorder": "LAV1", "groups": [p(L1, "Cas", ["0337_0015", "0407_0016", "0437_0017", "0507_0018", "0537_0019"])]},
    "Pastry": {"recorder": "LAV2", "groups": [p(L2, "PastryTime", ["0421_0013", "0451_0014", "0521_0015"]),
                                             p(L2, "PastryTime", ["0534_0016"])],
               "group_labels": ["Pastry", "Pastry - after recorder restart at 05-34"]},
    "Nack": {"recorder": "LAV3", "groups": [p(L3, "Nack Game 2", ["0421_0056", "0451_0057", "0521_0058"])]},
    "Prismat": {"recorder": "LAV4", "groups": [p(L4, "Prismat 2", ["0421_0022", "0451_0023", "0521_0024"])]},
}}
n = 0
for g in (g2, g1):
    for lav in g["lavs"].values():
        for grp in lav["groups"]:
            for f in grp:
                assert os.path.exists(f), f
                n += 1
json.dump(g2, open(f"{S}/manifest_g2.json", "w"), indent=1)
json.dump(g1, open(f"{S}/manifest_g1.json", "w"), indent=1)
print(f"manifests written; all {n} chunk paths exist")
