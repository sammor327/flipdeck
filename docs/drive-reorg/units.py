import json,io,re
def norm(s): return re.sub(r"[^a-z0-9]","",s.lower().strip())
def load():
    dr=json.load(io.open('drive.json',encoding='utf-8'))
    return dr
SKIP={"resources","showassets","assets","projectfiles","vods"}
def units(dr):
    folders=sorted(set(r[0].strip('/') for r in dr if r[1]=='Folder'))
    u=[]
    for p in folders:
        parts=p.split('/'); n=len(parts); t=parts[1] if n>1 else None
        if t in ("Footage and Video Catchall","Live Streams + Events"):
            if n==3 and parts[2] not in ("2025","Shorts"): u.append(p)
            elif n==4 and parts[2]=="2025": u.append(p)
            elif n==4 and parts[2]=="Shorts": u.append(p)
        elif t=="Reoccurring Content":
            if n==4 and norm(parts[3]) not in SKIP: u.append(p)
            elif n==5 and parts[3]=="2025": u.append(p)
        elif t=="Written Content":
            if n==3 and parts[2]!="Resources": u.append(p)
    # drop parents that have a child unit (keep leaf-most), except keep series containers out
    uset=set(u)
    out=[p for p in u if not any(q!=p and q.startswith(p+'/') for q in uset)]
    return sorted(out)
