import sys, json, io

SRC = r"C:\Users\sammo\Downloads\Folder-Hierarchy.txt"
lines = io.open(SRC, encoding='utf-8', errors='replace').read().split('\n')
start = next(i for i,l in enumerate(lines) if l.startswith("Turn'em Sideways/"))

stack = []          # list of names by depth
paths = []          # (path, is_folder)
for raw in lines[start:]:
    if not raw.strip():
        continue
    indent = len(raw) - len(raw.lstrip(' '))
    if indent % 4 != 0:
        # unexpected; normalise
        pass
    d = indent // 4
    name = raw.strip()
    isdir = name.endswith('/')
    nm = name[:-1] if isdir else name
    stack = stack[:d]
    stack.append(nm)
    paths.append(('/'.join(stack), isdir))

json.dump(paths, io.open(sys.argv[1],'w',encoding='utf-8'))
print("nas entries:", len(paths))
folders=[p for p,d in paths if d]
print("nas folders:", len(folders))
# depth distribution
from collections import Counter
c=Counter(p.count('/') for p,d in paths if d)
print(sorted(c.items()))
