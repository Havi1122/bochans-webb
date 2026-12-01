# SWEREF 99 TM (EPSG:3006) med Gauss-Krügers formler (Lantmäteriets serieutveckling). Samma räkning görs i JavaScript i sajten.
import math
A_, F_ = 6378137.0, 1 / 298.257222101
K0, LON0, FN, FE = 0.9996, math.radians(15.0), 0.0, 500000.0
def sweref(lat, lng):
    e2 = F_ * (2 - F_); n = F_ / (2 - F_); ah = A_ / (1 + n) * (1 + n * n / 4 + n ** 4 / 64)
    A, B, C, D = e2, (5 * e2 ** 2 - e2 ** 3) / 6, (104 * e2 ** 3 - 45 * e2 ** 4) / 120, 1237 * e2 ** 4 / 1260
    fi, la = math.radians(lat), math.radians(lng)
    s2 = math.sin(fi) ** 2
    fik = fi - math.sin(fi) * math.cos(fi) * (A + B * s2 + C * s2 ** 2 + D * s2 ** 3)
    dl = la - LON0
    xi = math.atan(math.tan(fik) / math.cos(dl)); eta = math.atanh(math.cos(fik) * math.sin(dl))
    b = [n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16 + 41 * n ** 4 / 180, 13 * n ** 2 / 48 - 3 * n ** 3 / 5 + 557 * n ** 4 / 1440, 61 * n ** 3 / 240 - 103 * n ** 4 / 140, 49561 * n ** 4 / 161280]
    N = K0 * ah * (xi + sum(bb * math.sin(2 * (i + 1) * xi) * math.cosh(2 * (i + 1) * eta) for i, bb in enumerate(b))) + FN
    E = K0 * ah * (eta + sum(bb * math.cos(2 * (i + 1) * xi) * math.sinh(2 * (i + 1) * eta) for i, bb in enumerate(b))) + FE
    return E, N
def wgs(E, N):
    """Omvänt, genom att stega sig fram: räcker för kontroller."""
    lat, lng = 58.0, 15.0
    for _ in range(40):
        e, n = sweref(lat, lng); h = 1e-6
        e1, n1 = sweref(lat + h, lng); e2, n2 = sweref(lat, lng + h)
        a, b, c, d = (e1 - e) / h, (e2 - e) / h, (n1 - n) / h, (n2 - n) / h
        det = a * d - b * c; de, dn = E - e, N - n
        lat += (d * de - b * dn) / det; lng += (-c * de + a * dn) / det
    return lat, lng
if __name__ == "__main__":
    import json
    import sys
    d = json.load(open(sys.argv[1]))   # ett sparat svar från Lantmäteriets STAC-sökning
    varst = 0
    for x in d["features"][:60]:
        pb, bb = x["properties"].get("proj:bbox"), x.get("bbox")
        if not pb or x["properties"].get("proj:code") != "EPSG:3006": continue
        h = [wgs(E, N) for E in (pb[0], pb[2]) for N in (pb[1], pb[3])]
        mina = [min(p[1] for p in h), min(p[0] for p in h), max(p[1] for p in h), max(p[0] for p in h)]
        fel = max(abs(a - b) for a, b in zip(mina, bb)); varst = max(varst, fel)
    print("största skillnad mot Lantmäteriets egna hörn:", f"{varst:.2e} grader (", round(varst * 111000 * 1000, 2), "mm )")
    print("Stortorget:", [round(v, 2) for v in sweref(56.0462, 12.6945)], "| Linnéplatsen Göteborg:", [round(v, 2) for v in sweref(57.6905, 11.9530)])
