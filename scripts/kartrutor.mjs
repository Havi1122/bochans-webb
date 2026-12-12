// Kartvyns underlag: samma OpenStreetMap-data som kvartersbilderna (data/karta.json), uppdelad i rutor om en kilometer
// så att kartan bara hämtar det som syns. Plus en översikt för när man ser hela staden.
//
//   <ut>/index.json      { o, s, ruta, rutor: ["cx_cy", ...] }
//   <ut>/oversikt.json   kust, vatten, större grönytor, järnväg och de större vägarna, förenklade
//   <ut>/r/<cx>_<cy>.json  allt i rutan: hus (h), vägar (v), vatten (w), grönt (g), järnväg (b), kust och vattendrag (k)
//
// Koordinaterna är kartenheter (en halv meter, x österut och y söderut från d.o), räknade från rutans hörn
// och packade som i karta.json: [x0, y0, dx, dy, ...], med klass eller våningar först där lagret har det.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";

export const RUTA = 2000; // en kilometer

const ring = (a, from) => { const p = [[a[from], a[from + 1]]]; for (let i = from + 2; i < a.length; i += 2) p.push([p[p.length - 1][0] + a[i], p[p.length - 1][1] + a[i + 1]]); return p; };
const packa = (pts, head = [], ox = 0, oy = 0) => {
  const u = [...head, pts[0][0] - ox, pts[0][1] - oy];
  for (let i = 1; i < pts.length; i++) u.push(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return u;
};
const yta = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; s += a * d - c * b; } return Math.abs(s / 2); };
function forenkla(pts, tol) { // Douglas–Peucker
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(), [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let mx = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > mx) { mx = d; mi = i; } }
    if (mx > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

export function kartrutor(ut) {
  const d = JSON.parse(readFileSync(new URL("../data/karta.json", import.meta.url), "utf8"));
  rmSync(ut, { recursive: true, force: true });
  mkdirSync(ut + "/r", { recursive: true });
  const LAGER = [["hus", "h", 1], ["vag", "v", 1], ["vatten", "w", 0], ["gront", "g", 0], ["bana", "b", 0], ["kust", "k", 0]];
  const rutor = new Map();
  const ruta = (cx, cy) => { const k = cx + "_" + cy; if (!rutor.has(k)) rutor.set(k, { cx, cy, h: [], v: [], w: [], g: [], b: [], k: [] }); return rutor.get(k); };
  for (const [namn, kort, head] of LAGER) {
    for (const a of d[namn]) {
      const pts = ring(a, head);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      // Stora ytor och långa linjer delas inte: de följer med i varje ruta de rör vid.
      for (let cx = Math.floor(x0 / RUTA); cx <= Math.floor(x1 / RUTA); cx++)
        for (let cy = Math.floor(y0 / RUTA); cy <= Math.floor(y1 / RUTA); cy++) {
          const r = ruta(cx, cy);
          r[kort].push(packa(pts, head ? [a[0]] : [], cx * RUTA, cy * RUTA));
        }
    }
  }
  let bytes = 0;
  for (const [k, r] of rutor) {
    const o = {};
    for (const [, kort] of LAGER) if (r[kort].length) o[kort] = r[kort];
    const s = JSON.stringify(o);
    writeFileSync(`${ut}/r/${k}.json`, s); bytes += s.length;
  }
  // Översikten: det som syns när hela staden får plats.
  const ov = { k: [], w: [], g: [], b: [], v: [] };
  for (const a of d.kust) { const p = forenkla(ring(a, 0), 6); if (p.length > 1) ov.k.push(packa(p)); }
  for (const a of d.vatten) { const p = ring(a, 0); if (yta(p) * d.s * d.s > 8000) ov.w.push(packa(forenkla(p, 4))); }
  for (const a of d.gront) { const p = ring(a, 0); if (yta(p) * d.s * d.s > 20000) ov.g.push(packa(forenkla(p, 6))); }
  for (const a of d.bana) { const p = forenkla(ring(a, 0), 6); if (p.length > 1) ov.b.push(packa(p)); }
  for (const a of d.vag) if (a[0] <= 1) { const p = forenkla(ring(a, 1), 5); if (p.length > 1) ov.v.push(packa(p, [a[0]])); }
  const ovs = JSON.stringify(ov);
  writeFileSync(`${ut}/oversikt.json`, ovs);
  writeFileSync(`${ut}/index.json`, JSON.stringify({ kalla: d.kalla, o: d.o, s: d.s, ruta: RUTA, rutor: [...rutor.keys()] }));
  return { rutor: rutor.size, kB: Math.round(bytes / 1024), oversikt: Math.round(ovs.length / 1024) };
}
