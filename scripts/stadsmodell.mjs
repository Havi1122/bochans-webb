// Delar upp kartdatan (data/karta.json) i rutor om 500 meter. Den ritade staden på startsidan (src/stad3d.js)
// laddar bara rutorna kring kameran, efter hand som den flyger.
//
//   <ut>/grund.json        rutnätet, vilka rutor som finns, land (trianglar) och kustlinjen
//   <ut>/r/<cx>_<cy>.json  en ruta: h = hus [våningar, x0, y0, dx, dy, ...], v = vägar [klass, ...], j = järnväg,
//                          g = grönytor och s = vatten som {p: [x, y, ...], t: [trianglar]}
// Allt i kartans egna enheter (0,5 m, y växer söderut), räknat från rutans nordvästra hörn.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { trianglar, yta } from "../src/tri.mjs";

const RUTA = 1000; // 500 m

const ring = (a, from) => {
  const p = [a[from], a[from + 1]];
  for (let i = from + 2; i < a.length; i += 2) p.push(p[p.length - 2] + a[i], p[p.length - 2 + 1] + a[i + 1]);
  return p;
};
// Glesar ut en linje eller ring: tar bort punkter som ligger närmare linjen mellan grannarna än tol (Douglas–Peucker).
function glesa(p, tol) {
  const n = p.length >> 1;
  if (n < 4) return p;
  const kvar = new Uint8Array(n); kvar[0] = kvar[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = p[2 * a], ay = p[2 * a + 1], bx = p[2 * b], by = p[2 * b + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    let bast = -1, d2 = tol * tol;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((p[2 * i] - ax) * dx + (p[2 * i + 1] - ay) * dy) / l2));
      const ex = p[2 * i] - ax - t * dx, ey = p[2 * i + 1] - ay - t * dy, e = ex * ex + ey * ey;
      if (e > d2) { d2 = e; bast = i; }
    }
    if (bast > 0) { kvar[bast] = 1; stack.push([a, bast], [bast, b]); }
  }
  const ut = [];
  for (let i = 0; i < n; i++) if (kvar[i]) ut.push(p[2 * i], p[2 * i + 1]);
  return ut;
}
const mitt = (p) => { let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } return [x / (p.length / 2), y / (p.length / 2)]; };

// Land och kust ur kartdatan: den långa kustlinjen från norr till söder, sluten runt östsidan, och öarna. Havet är allt annat.
// Ger { land: [ring, ...], kust: [linje, ...] } i kartans egna enheter (x österut, y söderut).
export function landmassa(d) {
  const bitar = d.kust.map((a) => ring(a, 0));
  const nyckel = (x, y) => x + "," + y;
  const andar = new Map();
  bitar.forEach((p, i) => { for (const e of [0, 1]) { const k = e ? nyckel(p[p.length - 2], p[p.length - 1]) : nyckel(p[0], p[1]); (andar.get(k) || andar.set(k, []).get(k)).push([i, e]); } });
  const tagen = new Set(), kedjor = [];
  const vand = (p) => { const u = []; for (let i = p.length - 2; i >= 0; i -= 2) u.push(p[i], p[i + 1]); return u; };
  bitar.forEach((p, i) => {
    if (tagen.has(i)) return;
    tagen.add(i);
    let k = p.slice();
    for (const fram of [true, false]) {
      for (;;) {
        const key = fram ? nyckel(k[k.length - 2], k[k.length - 1]) : nyckel(k[0], k[1]);
        const nasta = (andar.get(key) || []).find(([j]) => !tagen.has(j));
        if (!nasta) break;
        const [j, e] = nasta; tagen.add(j);
        const q = (e === 0) === fram ? bitar[j] : vand(bitar[j]);
        k = fram ? k.concat(q.slice(2)) : q.slice(0, -2).concat(k);
      }
    }
    kedjor.push(k);
  });
  kedjor.sort((a, b) => b.length - a.length);
  const kust = glesa(kedjor[0], 2);
  // Kusten går från nordväst till sydost. Slut ringen österut, långt utanför det som ritas.
  const norr = kust[1] < kust[kust.length - 1] ? 0 : 1; // vilken ände som ligger i norr (minst y)
  const k = norr === 0 ? kust : vand(kust);
  const OST = 40000;
  const land = k.concat([OST, k[k.length - 1], OST, k[1]]);
  const oar = kedjor.slice(1).filter((p) => p[0] === p[p.length - 2] && p[1] === p[p.length - 1] && Math.abs(p[0]) < 6000).map((p) => glesa(p.slice(0, -2), 1.5));
  return { land: [land, ...oar], kust: [k, ...oar.map((p) => p.concat(p.slice(0, 2)))] };
}

export function stadsmodell(ut) {
  const d = JSON.parse(readFileSync(new URL("../data/karta.json", import.meta.url), "utf8"));
  rmSync(ut, { recursive: true, force: true });
  mkdirSync(ut + "/r", { recursive: true });
  const rutor = new Map();
  const ruta = (x, y) => {
    const cx = Math.floor(x / RUTA), cy = Math.floor(y / RUTA), k = cx + "_" + cy;
    if (!rutor.has(k)) rutor.set(k, { cx, cy, h: [], v: [], j: [], g: [], s: [] });
    return rutor.get(k);
  };
  const packa = (p, r, head = []) => {
    const a = [...head, p[0] - r.cx * RUTA, p[1] - r.cy * RUTA];
    for (let i = 2; i < p.length; i += 2) a.push(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    return a;
  };
  for (const a of d.hus) {
    const p = ring(a, 1), m2 = Math.abs(yta(p)) * d.s * d.s;
    if (m2 < 14 || p.length < 6) continue; // friggebodar och skräp
    const [x, y] = mitt(p), r = ruta(x, y);
    r.h.push(packa(p, r, [a[0] || (m2 < 45 ? 1 : m2 < 220 ? 2 : m2 < 600 ? 3 : 4)]));
  }
  for (const a of d.vag) {
    if (a[0] > 3) continue; // stigar ritas inte
    const p = glesa(ring(a, 1), 1.5), [x, y] = mitt(p), r = ruta(x, y);
    r.v.push(packa(p, r, [a[0]]));
  }
  for (const a of d.bana) { const p = glesa(ring(a, 0), 1.5), [x, y] = mitt(p), r = ruta(x, y); r.j.push(packa(p, r)); }
  const ytor = (rader, falt, minst) => {
    for (const a of rader) {
      const p = glesa(ring(a, 0), 3);
      if (p.length < 6 || Math.abs(yta(p)) * d.s * d.s < minst) continue;
      const [x, y] = mitt(p), r = ruta(x, y), q = packa(p, r);
      r[falt].push({ p: q, t: trianglar(p) });
    }
  };
  ytor(d.gront, "g", 600);
  ytor(d.vatten, "s", 150);

  const { land, kust } = landmassa(d);
  const grund = {
    s: d.s, ruta: RUTA, o: d.o, kalla: d.kalla, hamtad: d.hamtad,
    rutor: [...rutor.keys()],
    land: land.map((p) => ({ p, t: trianglar(p) })),
    kust,
  };
  writeFileSync(ut + "/grund.json", JSON.stringify(grund));
  let byte = JSON.stringify(grund).length;
  for (const [key, r] of rutor) {
    const s = JSON.stringify({ h: r.h, v: r.v, j: r.j, g: r.g, s: r.s });
    writeFileSync(`${ut}/r/${key}.json`, s);
    byte += s.length;
  }
  return { rutor: rutor.size, kB: Math.round(byte / 1024), grund: Math.round(JSON.stringify(grund).length / 1024) };
}

if (process.argv[1] && process.argv[1].endsWith("stadsmodell.mjs")) console.log(stadsmodell(process.argv[2] || "site/stad"));
