"""plan.py: vilka kartrutor flygkartan över Helsingborg behöver.

    python3 brand/flygkarta/plan.py            (skriver public/verktyg/flygkarta/plan.json, och en bild av planen i shots/)

Rutnätet ligger i SWEREF 99 TM. Nivå 0 har 0,4 m per bildpunkt och rutor om 256 punkter (102,4 m), varje nivå över den
är dubbelt så grov. Områdena räknas ut i celler om 204,8 m (två rutor på nivå 0), och varje cell blir sedan fyra rutor. Nivå 0 görs bara där det är tätbebyggt, och alltid kring de annonser som finns just nu. De grövre
nivåerna görs runt om, så att kameran har något att se på håll. Inget görs i havet.
Husen och kusten kommer från data/karta.json (OpenStreetMap), samma underlag som kvarterskartorna.
"""
import json, math, os, subprocess, sys, tempfile
import numpy as np, cv2
HAR = os.path.dirname(os.path.abspath(__file__)); ROT = os.path.dirname(os.path.dirname(HAR))
sys.path.insert(0, HAR)
from sweref import sweref, wgs

M0, RUTA, NIV = 0.4, 256, 4
S0 = M0 * 512; STOR = S0 * 2 ** (NIV - 1)       # cellerna som områdena räknas i är 512 punkter, alltså 2 x 2 rutor
TAT_YTA, TAT_HUS = 5000, 3          # en ruta räknas som tätbebyggd med så här mycket byggd yta (m2) eller så här många större hus
MITT = sweref(56.0462, 12.6945)     # Stortorget: härifrån och utåt görs rutorna, så att en provbild kommer tidigt
UT = os.path.join(ROT, "public", "verktyg", "flygkarta", "plan.json")

k = json.load(open(os.path.join(ROT, "data", "karta.json")))
with tempfile.TemporaryDirectory() as tmp:      # landytan räknas ut av samma skript som den ritade staden använde
    subprocess.run(["node", os.path.join(ROT, "scripts", "stadsmodell.mjs"), tmp], check=True, capture_output=True)
    g = json.load(open(os.path.join(tmp, "grund.json")))
KX, KY = 111320 * math.cos(math.radians(k["o"][0])), 110574
def sw(x, y): return sweref(k["o"][0] - y * k["s"] / KY, k["o"][1] + x * k["s"] / KX)
hus = []
for a in k["hus"]:
    xs, ys = [a[1]], [a[2]]
    for i in range(3, len(a), 2): xs.append(xs[-1] + a[i]); ys.append(ys[-1] + a[i + 1])
    n = len(xs); area = 0.5 * abs(sum(xs[i] * ys[(i + 1) % n] - xs[(i + 1) % n] * ys[i] for i in range(n))) * k["s"] ** 2
    hus.append((*sw(sum(xs) / n, sum(ys) / n), area))
p = np.array(hus)
land = [np.array([sw(y["p"][i], y["p"][i + 1]) for i in range(0, len(y["p"]), 2)]) for y in g["land"]]
E0 = math.floor(p[:, 0].min() / STOR) * STOR; N0 = math.ceil(p[:, 1].max() / STOR) * STOR
W = int(math.ceil((p[:, 0].max() - E0) / STOR)) * 8; H = int(math.ceil((N0 - p[:, 1].min()) / STOR)) * 8
PX = 8; lr = np.zeros((H * PX, W * PX), np.uint8)
for q in land: cv2.fillPoly(lr, [np.round(np.stack([(q[:, 0] - E0) / S0 * PX, (N0 - q[:, 1]) / S0 * PX], 1)).astype(np.int32)], 1)
landandel = lr.reshape(H, PX, W, PX).mean((1, 3))
ix = ((p[:, 0] - E0) // S0).astype(int); iy = ((N0 - p[:, 1]) // S0).astype(int)
yta = np.zeros((H, W)); np.add.at(yta, (iy, ix), p[:, 2])
stora = np.zeros((H, W)); np.add.at(stora, (iy, ix), (p[:, 2] > 400) * 1.0)
k3 = np.ones((3, 3), np.uint8)
tat = (((yta > TAT_YTA) | (stora >= TAT_HUS)) & (landandel > 0.02)).astype(np.uint8)
tat = cv2.morphologyEx(tat, cv2.MORPH_CLOSE, k3)
n, lab, stat, _ = cv2.connectedComponentsWithStats(tat, connectivity=8)
z0 = np.zeros_like(tat)
for i in range(1, n):
    if stat[i, cv2.CC_STAT_AREA] >= 8: z0[lab == i] = 1
# dagens annonser: rutan de ligger i och rutorna intill ska alltid finnas
hem = [h for h in json.load(open(os.path.join(ROT, "data", "annonser.json")))["hem"] if h.get("lat")]
kring = np.zeros_like(z0)
for h in hem:
    E, N = sweref(h["lat"], h["lng"]); a, b = int((E - E0) // S0), int((N0 - N) // S0)
    if 0 <= a < W and 0 <= b < H: kring[b, a] = 1
z0 |= cv2.dilate(kring, k3) & (landandel > 0).astype(np.uint8)
# det som redan står i planen ligger kvar, så att kartan inte krymper när en annons försvinner
if os.path.exists(UT):
    for x, y in json.load(open(UT))["t"]["0"]:
        if 0 <= y // 2 < H and 0 <= x // 2 < W: z0[y // 2, x // 2] = 1
def upp(m): return m.reshape(m.shape[0] // 2, 2, m.shape[1] // 2, 2).max((1, 3))
l1 = upp((landandel > 0).astype(np.uint8)); l2 = upp(l1); l3 = upp(l2)
z1 = cv2.dilate(upp(z0), k3) & l1
z2 = (cv2.dilate(upp(z1), k3) & l2) | upp(z1)
z3 = (cv2.dilate(upp(z2), k3) & l3) | upp(z2)       # varje ruta har sin förälder, så att det finns något att visa medan den laddas
f1 = upp(z0)
lista = lambda m: [[2 * int(x) + i, 2 * int(y) + j] for y, x in zip(*np.nonzero(m)) for j in (0, 1) for i in (0, 1)]
ys, xs = np.nonzero(z3); horn = [wgs(E0 + x * STOR, N0 - y * STOR) for x in (xs.min(), xs.max() + 1) for y in (ys.min(), ys.max() + 1)]
bbox = [round(min(h[1] for h in horn), 5), round(min(h[0] for h in horn), 5), round(max(h[1] for h in horn), 5), round(max(h[0] for h in horn), 5)]
plan = dict(namn="helsingborg", stac="https://api.lantmateriet.se/stac-bild/v1", samling="orto-a2-2026", bbox=bbox, origo=[E0, N0], m0=M0, ruta=RUTA, nivaer=NIV,
            mitt=[round(MITT[0], 1), round(MITT[1], 1)], t={str(z): lista(m) for z, m in ((0, z0), (1, z1), (2, z2), (3, z3))}, f={"1": lista(f1)})
json.dump(plan, open(UT, "w"), separators=(",", ":"))
print("origo", E0, N0, "| område (lng, lat)", bbox, "| annonser i planen:", int(sum(z0[int((N0 - sweref(h["lat"], h["lng"])[1]) // S0), int((sweref(h["lat"], h["lng"])[0] - E0) // S0)] for h in hem)), "av", len(hem))
for z, m in ((0, z0), (1, z1), (2, z2), (3, z3)): print(f"  nivå {z}: {4 * int(m.sum())} rutor, {m.sum() * (S0 * 2 ** z / 1000) ** 2:.0f} km2")
print(f"  färg: {4 * int(f1.sum())} rutor. Planfilen är {os.path.getsize(UT) // 1024} kB.")
vis = np.full((H, W, 3), 255, np.uint8); vis[landandel == 0] = (235, 225, 215)
for m, c in ((z3, (236, 244, 236)), (z2, (222, 238, 222)), (z1, (200, 228, 200))): vis[cv2.resize(m, (W, H), interpolation=cv2.INTER_NEAREST) > 0] = c
vis[z0 > 0] = (110, 160, 110); vis[kring > 0] = (60, 90, 200)
os.makedirs(os.path.join(ROT, "shots"), exist_ok=True)
cv2.imwrite(os.path.join(ROT, "shots", "flygkarta-plan.png"), cv2.resize(vis, (W * 6, H * 6), interpolation=cv2.INTER_NEAREST))
