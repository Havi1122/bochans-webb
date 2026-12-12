// Ritar en liten kvartersbild för en adress: husen sedda snett uppifrån i tusch, med annonsens hus i färg.
// Bilden görs av OpenStreetMap-data (data/karta.json, se scripts/kartdata.py) och används där vi inte har rätt till värdens foton.
import { readFileSync } from "node:fs";
import { ACC, ACC2 } from "../src/sajt.mjs";

const CELL = 400; // rutnät för uppslag, i kartenheter (200 m)
let K = null;

function ring(a, from) { // packad form: [.., x0, y0, dx, dy, ...] -> [[x, y], ...]
  const pts = [[a[from], a[from + 1]]];
  for (let i = from + 2; i < a.length; i += 2) pts.push([pts[pts.length - 1][0] + a[i], pts[pts.length - 1][1] + a[i + 1]]);
  return pts;
}
function load() {
  if (K) return K;
  const d = JSON.parse(readFileSync(new URL("../data/karta.json", import.meta.url), "utf8"));
  const lager = (rows, head) => rows.map((a) => {
    const pts = ring(a, head); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { k: head ? a[0] : 0, pts, x0, y0, x1, y1 };
  });
  const L = { hus: lager(d.hus, 1), vag: lager(d.vag, 1), vatten: lager(d.vatten, 0), gront: lager(d.gront, 0), kust: lager(d.kust, 0), bana: lager(d.bana, 0) };
  const index = {};
  for (const [namn, rows] of Object.entries(L)) {
    const g = (index[namn] = new Map());
    rows.forEach((f, i) => {
      for (let cx = Math.floor(f.x0 / CELL); cx <= Math.floor(f.x1 / CELL); cx++)
        for (let cy = Math.floor(f.y0 / CELL); cy <= Math.floor(f.y1 / CELL); cy++) {
          const key = cx + "," + cy; (g.get(key) || g.set(key, []).get(key)).push(i);
        }
    });
  }
  const kx = 111320 * Math.cos((d.o[0] * Math.PI) / 180), ky = 110574;
  K = { d, L, index, xy: (lat, lng) => [((lng - d.o[1]) * kx) / d.s, (-(lat - d.o[0]) * ky) / d.s] };
  return K;
}
function inom(namn, x0, y0, x1, y1) {
  const { L, index } = load(); const set = new Set();
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
    for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++)
      for (const i of index[namn].get(cx + "," + cy) || []) set.add(i);
  return [...set].map((i) => L[namn][i]).filter((f) => f.x1 >= x0 && f.x0 <= x1 && f.y1 >= y0 && f.y0 <= y1);
}
const area = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; s += x1 * y2 - x2 * y1; } return s / 2; };
function inne(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function avstand(pts, x, y) { // kortaste avståndet från punkten till husets kant
  let m = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return m;
}

// Läget i siffror: hur långt det är fågelvägen till Knutpunkten, närmaste tågstation, havet och närmaste grönområde.
// Räknas vid bygget ur samma kartdata. Stationernas lägen är från OpenStreetMap (Nominatim), lästa 12 december 2026.
export const STATIONER = [
  ["Knutpunkten", 56.04385, 12.69468], ["Ramlösa", 56.0233, 12.7279], ["Maria", 56.0753, 12.7108],
  ["Ödåkra", 56.10618, 12.74541], ["Rydebäck", 55.96571, 12.78285], ["Kattarp", 56.14451, 12.77814],
];
let HAV = null;
function havet() { // kustlinjen mot Öresund: den längsta sammanhängande kedjan av kustbitar (bäckar och åar räknas inte)
  if (HAV) return HAV;
  const k = landmassaKust(load().d);
  HAV = [];
  for (let i = 0; i + 3 < k.length; i += 2) HAV.push([k[i], k[i + 1], k[i + 2], k[i + 3]]);
  return HAV;
}
function landmassaKust(d) {
  const bitar = d.kust.map((a) => { const p = [a[0], a[1]]; for (let i = 2; i < a.length; i += 2) p.push(p[p.length - 2] + a[i], p[p.length - 1] + a[i + 1]); return p; });
  const nyckel = (x, y) => x + "," + y, andar = new Map();
  bitar.forEach((p, i) => { for (const e of [0, 1]) { const k = e ? nyckel(p[p.length - 2], p[p.length - 1]) : nyckel(p[0], p[1]); (andar.get(k) || andar.set(k, []).get(k)).push([i, e]); } });
  const tagen = new Set(); let basta = [];
  const vand = (p) => { const u = []; for (let i = p.length - 2; i >= 0; i -= 2) u.push(p[i], p[i + 1]); return u; };
  bitar.forEach((p, i) => {
    if (tagen.has(i)) return;
    tagen.add(i); let k = p.slice();
    for (const fram of [true, false]) for (;;) {
      const key = fram ? nyckel(k[k.length - 2], k[k.length - 1]) : nyckel(k[0], k[1]);
      const nasta = (andar.get(key) || []).find(([j]) => !tagen.has(j));
      if (!nasta) break;
      const [j, e] = nasta; tagen.add(j);
      const q = (e === 0) === fram ? bitar[j] : vand(bitar[j]);
      k = fram ? k.concat(q.slice(2)) : q.slice(0, -2).concat(k);
    }
    if (k.length > basta.length) basta = k;
  });
  return basta;
}
const segAvst = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const meter = (lat1, lng1, lat2, lng2) => Math.hypot((lng2 - lng1) * 111320 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180), (lat2 - lat1) * 110574);
export function lage(lat, lng) {
  const { d, xy } = load();
  const [x, y] = xy(lat, lng);
  let hav = Infinity;
  for (const [ax, ay, bx, by] of havet()) hav = Math.min(hav, segAvst(x, y, ax, ay, bx, by));
  // Grönområden större än en halv hektar inom en kilometer. Mindre ytor är oftast gräsmattor mellan husen.
  let park = Infinity;
  const r = 1000 / d.s;
  for (const f of inom("gront", x - r, y - r, x + r, y + r)) {
    if (Math.abs(area(f.pts)) * d.s * d.s < 5000) continue;
    park = Math.min(park, inne(f.pts, x, y) ? 0 : avstand(f.pts, x, y));
  }
  const st = STATIONER.map(([namn, la, ln]) => [namn, meter(lat, lng, la, ln)]).sort((a, b) => a[1] - b[1])[0];
  const rund = (m) => (m < 1000 ? Math.round(m / 10) * 10 : Math.round(m / 100) * 100);
  return {
    knut: rund(meter(lat, lng, STATIONER[0][1], STATIONER[0][2])),
    station: [st[0], rund(st[1])],
    hav: Number.isFinite(hav) ? rund(hav * d.s) : null,
    park: Number.isFinite(park) ? rund(park * d.s) : null,
  };
}

// Färgerna är sajtens egna: papper, tusch och den grå-beige skalan.
const INK = "#121212", WALL = "#E2DED7", ROOF = "#FFFFFF", STREET = "#F1EFEA", GREEN = "#E9E6DF", WATER = "#DAD6CE";
const HOME_ROOF = ACC, HOME_WALL = ACC2;   // accentfärgen: huset som annonsen gäller
const TILT = 0.6;      // hur mycket marken trycks ihop: vi ser staden snett från söder
const WIDTHS = [15, 11, 8, 4.5]; // gatornas bredd i meter, efter klass

export function kartbild(lat, lng, { w = 640, h = 427, meter = 330 } = {}) {
  const { d, xy } = load();
  const [cx, cy] = xy(lat, lng);
  const px = w / (meter / d.s);               // bildpunkter per kartenhet
  const lift = 3.1 * px / d.s * 0.78;          // bildpunkter per våning
  const X = (x) => (x - cx) * px + w / 2, Y = (y) => (y - cy) * px * TILT + h * 0.56;
  const hw = w / 2 / px + 80, hh = (h / px / TILT) * 0.62 + 120;
  const box = [cx - hw, cy - hh, cx + hw, cy + hh];
  const n = (v) => Math.round(v);
  const path = (pts, close) => "M" + pts.map(([x, y]) => n(X(x)) + " " + n(Y(y))).join("L") + (close ? "Z" : "");
  const out = [];
  out.push(`<rect width="${w}" height="${h}" fill="#fff"/>`);
  const gr = inom("gront", ...box).map((f) => path(f.pts, true)).join("");
  if (gr) out.push(`<path d="${gr}" fill="${GREEN}"/>`);
  const va = inom("vatten", ...box).map((f) => path(f.pts, true)).join("");
  if (va) out.push(`<path d="${va}" fill="${WATER}" stroke="${INK}" stroke-width=".8"/>`);
  const vagar = inom("vag", ...box);
  for (const k of [3, 2, 1, 0]) {
    const dd = vagar.filter((f) => f.k === k).map((f) => path(f.pts)).join("");
    if (dd) out.push(`<path d="${dd}" fill="none" stroke="${STREET}" stroke-width="${n((WIDTHS[k] / d.s) * px * 0.8)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  const stig = vagar.filter((f) => f.k === 4).map((f) => path(f.pts)).join("");
  if (stig) out.push(`<path d="${stig}" fill="none" stroke="${INK}" stroke-opacity=".28" stroke-width=".7" stroke-dasharray="1.5 3" stroke-linecap="round"/>`);
  const ku = inom("kust", ...box).map((f) => path(f.pts)).join("");
  if (ku) out.push(`<path d="${ku}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`);
  const ba = inom("bana", ...box).map((f) => path(f.pts)).join("");
  if (ba) out.push(`<path d="${ba}" fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="7 4"/>`);

  // Husen ritas bakifrån och framåt, så att de närmaste täcker dem bakom.
  const hus = inom("hus", ...box).sort((a, b) => a.y1 - b.y1);
  // Annonsens hus: det som värdens koordinat ligger i, eller annars det närmaste inom 15 meter. Hittas inget sätts bara nålen ut.
  let hem = hus.find((f) => inne(f.pts, cx, cy));
  if (!hem) {
    let best = 30;
    for (const f of hus) { const a = avstand(f.pts, cx, cy); if (a < best) { best = a; hem = f; } }
  }
  let top = null;
  for (const f of hus) {
    const a = Math.abs(area(f.pts)) * d.s * d.s; // kvadratmeter
    if (a < 12 && f !== hem) continue; // bodar och skärmtak gör bara bilden rörig
    const lev = f.k || (a < 45 ? 1 : a < 220 ? 2 : a < 600 ? 3 : 4);
    const H = lev * lift * (f === hem ? 1 : 1), mine = f === hem;
    const pts = area(f.pts) > 0 ? f.pts : [...f.pts].reverse(); // medurs på skärmen
    const walls = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if (bx - ax >= 0) continue; // bara väggar som vetter mot oss
      walls.push(`M${n(X(ax))} ${n(Y(ay))}L${n(X(bx))} ${n(Y(by))}L${n(X(bx))} ${n(Y(by) - H)}L${n(X(ax))} ${n(Y(ay) - H)}Z`);
    }
    if (walls.length) out.push(`<path class="${mine ? "W" : "w"}" d="${walls.join("")}"/>`);
    const roof = "M" + pts.map(([x, y]) => n(X(x)) + " " + n(Y(y) - H)).join("L") + "Z";
    out.push(`<path class="${mine ? "R" : "r"}" d="${roof}"/>`);
    if (mine) { const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length; top = [X(mx), Y(my) - H]; }
  }
  if (!top) top = [w / 2, h * 0.56];
  kartbild.traff = hem ? (inne(hem.pts, cx, cy) ? "i huset" : "nära") : "ingen";
  // Nålen: samma som på startsidans stadsbild.
  const [tx, ty] = top;
  const nal = `<path d="M${n(tx)} ${n(ty)}V${n(ty - 30)}" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><circle cx="${n(tx)}" cy="${n(ty - 36)}" r="7" fill="${HOME_ROOF}" stroke="${INK}" stroke-width="1.6"/><circle cx="${n(tx)}" cy="${n(ty - 36)}" r="2.2" fill="${INK}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><style>path{stroke-linejoin:round}.w,.r,.W,.R{stroke:${INK}}.w{fill:${WALL};stroke-width:.7}.r{fill:${ROOF};stroke-width:.8}.W{fill:${HOME_WALL};stroke-width:1.1}.R{fill:${HOME_ROOF};stroke-width:1.4}</style><defs><filter id="t" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/></filter></defs><g filter="url(#t)">${out.join("")}</g>${nal}</svg>`;
}
