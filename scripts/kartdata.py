# Engångsverktyg: packar OpenStreetMap-data för Helsingborg till data/karta.json, som sajtbygget ritar annonsernas kartbilder från.
# Rådatan hämtas med Overpass (hus, vägar, vatten, grönytor och järnväg inom Helsingborgs kommun, "out tags geom")
# och läggs som hus-v.json, hus-o.json, hus-rel.json, vag.json och ovrigt.json i en mapp som ges som argument:
#   python3 scripts/kartdata.py /sökväg/till/osm
# Kartdata © OpenStreetMap-bidragsgivare, licens ODbL.
import json, math, sys, os, datetime
SRC = sys.argv[1]
LAT0, LNG0, S = 56.05, 12.70, 0.5          # origo och meter per enhet
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574
def xy(p): return (round((p["lon"] - LNG0) * KX / S), round(-(p["lat"] - LAT0) * KY / S))   # y växer söderut, som på en bild
def load(n):
    p = os.path.join(SRC, n + ".json")
    return json.load(open(p))["elements"] if os.path.exists(p) else []
def pack(pts, head=()):
    out = list(head) + [pts[0][0], pts[0][1]]
    for a, b in zip(pts, pts[1:]): out += [b[0] - a[0], b[1] - a[1]]
    return out
def dedupe(pts):
    out = [pts[0]]
    for p in pts[1:]:
        if p != out[-1]: out.append(p)
    return out
def simplify(pts, tol):
    # Douglas–Peucker
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts) - 1)]
    while st:
        a, b = st.pop(); (ax, ay), (bx, by) = pts[a], pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1; mx, mi = 0, -1
        for i in range(a + 1, b):
            d = abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L
            if d > mx: mx, mi = d, i
        if mx > tol: keep[mi] = True; st += [(a, mi), (mi, b)]
    return [p for p, k in zip(pts, keep) if k]
def levels(t):
    try:
        if "building:levels" in t: return max(1, min(30, round(float(t["building:levels"].replace(",", ".")))))
        if "height" in t: return max(1, min(30, round(float(t["height"].split()[0].replace(",", ".")) / 3)))
    except Exception: pass
    return 0
seen, hus = set(), []
for e in load("hus-v") + load("hus-o") + load("hus-rel"):
    if e["id"] in seen or "geometry" not in e: continue
    seen.add(e["id"]); pts = dedupe([xy(p) for p in e["geometry"]])
    if len(pts) < 4: continue
    t = e.get("tags", {})
    if t.get("building") in ("roof", "carport") or t.get("location") == "underground": continue
    hus.append(pack(simplify(pts[:-1] if pts[0] == pts[-1] else pts, 0.6), (levels(t),)))
KLASS = {"motorway": 0, "trunk": 0, "primary": 0, "motorway_link": 0, "trunk_link": 0, "primary_link": 0,
         "secondary": 1, "tertiary": 1, "secondary_link": 1, "tertiary_link": 1,
         "residential": 2, "unclassified": 2, "living_street": 2, "pedestrian": 2, "road": 2,
         "service": 3, "footway": 4, "path": 4, "cycleway": 4, "steps": 4}
vag = []
for e in load("vag"):
    t = e.get("tags", {}); k = KLASS.get(t.get("highway"))
    if k is None or "geometry" not in e or t.get("tunnel") in ("yes", "building_passage") or t.get("area") == "yes": continue
    if k == 3 and t.get("service") in ("parking_aisle", "driveway"): continue
    if k == 4 and t.get("footway") in ("sidewalk", "crossing"): continue
    pts = simplify(dedupe([xy(p) for p in e["geometry"]]), 0.8)
    if len(pts) > 1: vag.append(pack(pts, (k,)))
vatten, gront, kust, bana = [], [], [], []
for e in load("ovrigt"):
    t = e.get("tags", {})
    if "geometry" not in e: continue
    pts = dedupe([xy(p) for p in e["geometry"]])
    closed = pts[0] == pts[-1] and len(pts) > 3
    pts = simplify(pts[:-1], 1.0) + [pts[0]] if closed else simplify(pts, 1.0)
    if len(pts) < 2 or (closed and len(pts) < 4): continue
    if t.get("natural") == "coastline": kust.append(pack(pts))
    elif t.get("railway") == "rail":
        if t.get("tunnel") != "yes" and t.get("service") not in ("yard", "siding", "spur"): bana.append(pack(pts))
    elif t.get("natural") == "water" and closed: vatten.append(pack(pts[:-1]))
    elif "waterway" in t: kust.append(pack(pts))
    elif closed: gront.append(pack(pts[:-1]))
out = {"kalla": "© OpenStreetMap-bidragsgivare (ODbL)", "hamtad": datetime.date.today().isoformat(), "o": [LAT0, LNG0], "s": S,
       "hus": hus, "vag": vag, "vatten": vatten, "gront": gront, "kust": kust, "bana": bana}
os.makedirs("data", exist_ok=True)
json.dump(out, open("data/karta.json", "w"), separators=(",", ":"))
print({k: len(v) for k, v in out.items() if isinstance(v, list) and k != "o"}, round(os.path.getsize("data/karta.json") / 1e6, 2), "MB", "| hus med våningar:", sum(1 for h in hus if h[0]))
