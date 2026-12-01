// Den ritade staden: hela Helsingborg som pappersmodell i tusch, sedd från en kamera som flyger lågt över taken.
// Husen kommer från OpenStreetMap (data/karta.json, uppdelad i rutor av scripts/stadsmodell.mjs) och står där de står
// i verkligheten, så en ledig lägenhet kan pekas ut på sin riktiga plats: huset får färg.
//
//   kameran tittar alltid åt samma håll (ut mot Öresund) och glider i sidled och djupled mellan målen
//   bara rutorna kring kameran laddas, och det som ligger långt bort tonar ut i pappersvitt
//   ren WebGL, inga bibliotek
import { trianglar, yta } from "./tri.mjs";

const KX = 111320 * Math.cos((56.05 * Math.PI) / 180), KY = 110574;
// Meter öster och norr om kartans nollpunkt (56,05° N, 12,70° O).
export const plats = (lat, lng) => [(lng - 12.7) * KX, (lat - 56.05) * KY];

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const blanda = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const PAPPER = [255, 255, 255], TUSCH = [21, 21, 20];
const HAV = [232, 238, 238], GRONT = [239, 242, 235], VAG = [226, 223, 216], STORVAG = [207, 203, 195], JARN = [176, 171, 162];
const TAK = [255, 255, 255], VAGG_LJUS = [246, 244, 240], VAGG_MORK = [214, 210, 202];
const LANGST = 500; // längre hopp än så här (meter) flygs aldrig, så att marken inte rusar förbi
// Under flygningen stiger kameran: ju längre det är kvar, desto högre. Då syns huset den är på väg mot tidigt,
// och marken rusar inte förbi. Den sjunker ner igen när den närmar sig.
const LYFT = { tak: 0.9, per: 130, fri: 70, k: 5 };
// Efter ett klipp står kameran en bit före huset och en bit upp, och glider sedan fram och ner mot det.
const LANDA = { fore: 140, lyft: 0.7 };
// Hur dyrt ett hopp är för en kamera som hela tiden tittar åt samma håll: hus längre in i bilden syns redan,
// hus bakom kameran syns inte alls. Flygturen läggs så att hoppen blir billiga.
export const hoppkostnad = (a, b, riktning = 255) => {
  const v = (riktning * Math.PI) / 180, dx = b[0] - a[0], dy = b[1] - a[1];
  const fram = dx * Math.sin(v) + dy * Math.cos(v), sid = dx * Math.cos(v) - dy * Math.sin(v);
  return Math.hypot(sid, fram < 0 ? fram * 1.6 : fram * 0.6);
};
const SOL = [Math.sin((150 * Math.PI) / 180), Math.cos((150 * Math.PI) / 180)]; // ljuset kommer från sydsydost

const VERT = `
attribute vec3 aPos; attribute vec4 aCol;
uniform vec3 uCam, uRight, uUp, uFwd, uOff; uniform vec4 uK; uniform vec2 uZ;
varying vec3 vCol; varying vec2 vD;
void main(){
  vec3 d = aPos + uOff - uCam;
  float w = dot(d, uFwd);
  gl_Position = vec4(uK.x * dot(d, uRight) + uK.z * w, uK.y * dot(d, uUp) + uK.w * w, uZ.x * w + uZ.y, w);
  vCol = aCol.rgb;
  vD = d.xy;
}`;
// Avståndet räknas per bildpunkt: havet och landet är stora ytor, och då räcker det inte att räkna i hörnen.
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vCol; varying vec2 vD; uniform vec2 uFog; uniform vec3 uTopp; uniform float uVit;
void main(){
  float f = smoothstep(uFog.x, uFog.y, length(vD));
  // under texten ovanför staden tonar allt ut i papper, också höga hus som sticker upp
  float topp = 1. - smoothstep(uTopp.x, uTopp.x + uTopp.y, uTopp.z - gl_FragCoord.y);
  gl_FragColor = vec4(mix(vCol, vec3(1.), max(max(f, topp), uVit)), 1.);
}`;

// Samlar hörn: tre flyttal för läget och fyra byte för färgen, 16 byte per hörn.
function byggare() {
  let n = 0, tak = 2048, buf = new ArrayBuffer(tak * 16), f = new Float32Array(buf), b = new Uint8Array(buf);
  return {
    v(x, y, z, c) {
      if (n === tak) { tak *= 2; const nb = new ArrayBuffer(tak * 16); new Uint8Array(nb).set(b); buf = nb; f = new Float32Array(buf); b = new Uint8Array(buf); }
      const o = n * 4, q = n * 16 + 12;
      f[o] = x; f[o + 1] = y; f[o + 2] = z; b[q] = c[0]; b[q + 1] = c[1]; b[q + 2] = c[2]; b[q + 3] = 255; n++;
    },
    klar() { return { data: new Uint8Array(buf, 0, n * 16), antal: n }; },
  };
}

// Ett hus som ytor och linjer. p = [x, y, ...] i meter, h = höjd i meter.
function hus(ytor, linjer, p, h, tak, ljus, mork) {
  const n = p.length >> 1, moturs = yta(p) > 0;
  for (const t of trianglar(p)) ytor.v(p[2 * t], p[2 * t + 1], h, tak);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * j], by = p[2 * j + 1];
    let nx = by - ay, ny = ax - bx; const l = Math.hypot(nx, ny) || 1;
    if (!moturs) { nx = -nx; ny = -ny; }
    const c = blanda(mork, ljus, Math.max(0, Math.min(1, 0.5 + (0.5 * (nx * SOL[0] + ny * SOL[1])) / l)));
    ytor.v(ax, ay, 0, c); ytor.v(bx, by, 0, c); ytor.v(bx, by, h, c);
    ytor.v(ax, ay, 0, c); ytor.v(bx, by, h, c); ytor.v(ax, ay, h, c);
    linjer.v(ax, ay, h, TUSCH); linjer.v(bx, by, h, TUSCH);
    linjer.v(ax, ay, 0, TUSCH); linjer.v(bx, by, 0, TUSCH);
    // lodräta kanter bara i riktiga hörn, inte där väggen fortsätter rakt fram
    const k = (i + n - 1) % n, ux = ax - p[2 * k], uy = ay - p[2 * k + 1], vx = bx - ax, vy = by - ay;
    if (Math.abs(ux * vy - uy * vx) > 0.25 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) { linjer.v(ax, ay, 0, TUSCH); linjer.v(ax, ay, h, TUSCH); }
  }
}
const inne = (p, x, y) => {
  let i = false;
  for (let a = 0, n = p.length >> 1, b = n - 1; a < n; b = a++) {
    const ax = p[2 * a], ay = p[2 * a + 1], bx = p[2 * b], by = p[2 * b + 1];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) i = !i;
  }
  return i;
};
const avstand = (p, x, y) => {
  let m = Infinity;
  for (let a = 0, n = p.length >> 1, b = n - 1; a < n; b = a++) {
    const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return m;
};

// vy: { f: brännvidd i bildpunkter, hy: horisontens läge uppifrån, ax, ay: var på skärmen målet ska stå, hojd: kamerans höjd i meter }
export function createCity3D({ canvas, media, bas = "/stad/", farg, riktning = 255, onFrame, onKlar, onTappad }) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const ACC = hex(farg[0]), ACC2 = hex(farg[1]), ACC_LJUS = blanda(ACC, ACC2, 0.35);
  const loc = {};
  let lost = false, dead = false;

  const buffert = (m) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); return { b, n: m.antal }; };
  const setup = () => {
    const sh = (typ, src) => { const s = gl.createShader(typ); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, "aPos");
    gl.bindAttribLocation(prog, 1, "aCol");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    for (const k of ["uCam", "uRight", "uUp", "uFwd", "uOff", "uK", "uZ", "uFog", "uTopp", "uVit"]) loc[k] = gl.getUniformLocation(prog, k);
    gl.clearColor(1, 1, 1, 1);
    gl.polygonOffset(1, 1);
    return true;
  };
  try { if (!setup()) return null; } catch (e) { return null; }

  const yaw = (riktning * Math.PI) / 180;
  const FWD = [Math.sin(yaw), Math.cos(yaw), 0], RIGHT = [Math.cos(yaw), -Math.sin(yaw), 0], UP = [0, 0, 1];
  // f: brännvidd i bildpunkter, hor: horisontens läge uppifrån, ax/ay: var målet står, hojd: kamerans höjd i meter,
  // lut: hur många grader kameran tittar nedåt, topp: var texten ovanför slutar
  let vy = { f: 900, hor: 200, ax: 500, ay: 420, hojd: 85, lut: 0, topp: 0 };
  let hy = 200; // bildens mittpunkt i höjdled, som med lutning ligger under horisonten
  const rikta = () => {
    const th = (vy.lut * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
    FWD[0] = Math.sin(yaw) * c; FWD[1] = Math.cos(yaw) * c; FWD[2] = -s;
    UP[0] = Math.sin(yaw) * s; UP[1] = Math.cos(yaw) * s; UP[2] = c;
    hy = vy.hor + vy.f * Math.tan(th);
  };
  let W = 1, H = 1, dpr = 1, raf = 0, last = 0, drawn = 0, t = 0, seen = true, dirty = true, lugn = false;
  const st = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lyft: 0, lv: 0, satt: false, orbit: 0, orbitTo: 0, lx: 0, ly: 0, lxTo: 0, lyTo: 0, sc: 0, scTo: 0, vit: 0, klipp: null };
  const cam = [0, 0, 0], tmp = [0, 0, 0];
  const FRAM = [Math.sin(yaw), Math.cos(yaw)]; // blickens riktning längs marken
  // Där staden tonar ut i pappersvitt. När kameran stiger flyttas gränsen utåt, så att bilden inte bleknar av höjden.
  const DIMMA = (lyft = st.lyft) => { const k = 1 + 0.5 * lyft; return lugn ? [380 * k, 1050 * k] : [520 * k, 1500 * k]; };

  // ---- data ----
  let grund = null, land = null, kust = null, hav = null;
  const rutor = new Map(); // nyckel -> { laddar } | { ytor, linjer, mark, marklinjer, hus: [{ p, h }] }
  let finns = new Set(), ko = [], hamtar = 0, bygg = [];
  let lediga = [], markerade = new Map(), hl = null, hlLinjer = null, klarSagt = false, bildnr = 0;
  const MAXRUTOR = 110;
  const S = () => grund.s, R = () => grund.ruta * grund.s; // meter per enhet, meter per ruta

  const byggRuta = (key, d) => {
    const [cx, cy] = key.split("_").map(Number), ox = cx * grund.ruta, oy = cy * grund.ruta, s = S();
    const pkt = (a, from) => {
      const p = [(ox + a[from]) * s, -(oy + a[from + 1]) * s];
      for (let i = from + 2, x = a[from], y = a[from + 1]; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push((ox + x) * s, -(oy + y) * s); }
      return p;
    };
    const ytor = byggare(), linjer = byggare(), mark = byggare(), ml = byggare(), lista = [];
    for (const a of d.h) { const p = pkt(a, 1), h = a[0] * 3 + 1.5; lista.push({ p, h }); hus(ytor, linjer, p, h, TAK, VAGG_LJUS, VAGG_MORK); }
    for (const [falt, c] of [["g", GRONT], ["s", HAV]]) for (const y of d[falt]) { const p = pkt(y.p, 0); for (const i of y.t) mark.v(p[2 * i], p[2 * i + 1], 0, c); }
    for (const a of d.v) { const p = pkt(a, 1), c = a[0] === 0 ? STORVAG : VAG; for (let i = 0; i + 3 < p.length; i += 2) { ml.v(p[i], p[i + 1], 0, c); ml.v(p[i + 2], p[i + 3], 0, c); } }
    for (const a of d.j) { const p = pkt(a, 0); for (let i = 0; i + 3 < p.length; i += 2) { ml.v(p[i], p[i + 1], 0, JARN); ml.v(p[i + 2], p[i + 3], 0, JARN); } }
    rutor.set(key, { ytor: buffert(ytor.klar()), linjer: buffert(linjer.klar()), mark: buffert(mark.klar()), marklinjer: buffert(ml.klar()), hus: lista, cx, cy, sedd: bildnr });
    markera();
    stada();
    dirty = true;
  };
  const pump = () => {
    while (hamtar < 4 && ko.length) {
      const key = ko.shift();
      hamtar++;
      fetch(bas + "r/" + key + ".json").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && !dead) bygg.push([key, d]); }).catch(() => {})
        .finally(() => { hamtar--; if (!dead) { pump(); kick(); } });
    }
  };
  const begar = (key) => { if (finns.has(key) && !rutor.has(key)) { rutor.set(key, { laddar: true }); ko.push(key); } };
  // Minnet: rutor som inte har ritats på länge släpps, så att en lång flygtur inte fyller grafikminnet.
  const stada = () => {
    const klara = [...rutor].filter(([, r]) => !r.laddar);
    if (klara.length <= MAXRUTOR) return;
    klara.sort((a, b) => a[1].sedd - b[1].sedd);
    for (const [key, r] of klara.slice(0, klara.length - MAXRUTOR)) {
      if (bildnr - r.sedd < 240) break; // nyss ritad eller nyss hämtad i förväg: behövs
      for (const m of [r.ytor, r.linjer, r.mark, r.marklinjer]) gl.deleteBuffer(m.b);
      rutor.delete(key);
    }
  };
  // Rutorna inom räckhåll framför en punkt på marken.
  const kring = (x, y, fn, lyft = st.lyft) => {
    const r = R(), rad = DIMMA(lyft)[1] + 200, half = Math.atan2(W / 2, vy.f);
    for (let cx = Math.floor((x - rad) / r); cx <= Math.floor((x + rad) / r); cx++)
      for (let cy = Math.floor((-y - rad) / r); cy <= Math.floor((-y + rad) / r); cy++) {
        const mx = (cx + 0.5) * r - x, my = -(cy + 0.5) * r - y, fram = mx * Math.sin(yaw) + my * Math.cos(yaw), sid = Math.abs(mx * RIGHT[0] + my * RIGHT[1]);
        if (fram < -0.75 * r || fram > rad + 0.75 * r || sid > Math.max(0, fram) * Math.tan(half) + 0.9 * r) continue;
        fn(cx + "_" + cy);
      }
  };

  // De lediga lägenheternas hus får färg. Huset är det som koordinaten ligger i, annars det närmaste inom 15 meter.
  const markera = () => {
    if (!grund) return;
    let nytt = false;
    for (const l of lediga) {
      if (markerade.has(l.id)) continue;
      const r = R(), cx = Math.floor(l.x / r), cy = Math.floor(-l.y / r);
      let bast = null, d = 15, alla = true;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const key = cx + i + "_" + (cy + j), ruta = rutor.get(key);
        if (!ruta || ruta.laddar) { if (finns.has(key)) alla = false; continue; }
        for (const h of ruta.hus) {
          if (Math.abs(h.p[0] - l.x) > 150 || Math.abs(h.p[1] - l.y) > 150) continue;
          const a = inne(h.p, l.x, l.y) ? 0 : avstand(h.p, l.x, l.y);
          if (a < d) { d = a; bast = h; }
        }
      }
      if (!alla && d > 0) continue; // vänta tills grannrutorna finns, om huset inte redan är hittat
      if (bast && !bast.c) { let x = 0, y = 0; const n = bast.p.length >> 1; for (let i = 0; i < n; i++) { x += bast.p[2 * i]; y += bast.p[2 * i + 1]; } bast.c = [x / n, y / n]; }
      markerade.set(l.id, bast || { p: null, h: 9 });
      nytt = true;
    }
    if (!nytt) return;
    const ytor = byggare(), linjer = byggare(), klara = new Set();
    for (const h of markerade.values()) { if (h.p && !klara.has(h)) { klara.add(h); hus(ytor, linjer, h.p, h.h, ACC, ACC_LJUS, ACC2); } }
    if (hl) { gl.deleteBuffer(hl.b); gl.deleteBuffer(hlLinjer.b); }
    hl = buffert(ytor.klar()); hlLinjer = buffert(linjer.klar());
  };

  // ---- kamera ----
  const measure = () => {
    const m = media.getBoundingClientRect();
    if (!m.width || !m.height) return;
    W = m.width; H = m.height;
    dpr = Math.min(window.devicePixelRatio || 1, lugn ? 1 : 2);
    const tak = Math.sqrt(2600000 / (W * H * dpr * dpr));
    if (tak < 1) dpr *= tak;
    const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    dirty = true;
  };
  // Kameran för en siktpunkt på marken och en höjd: strålen genom den punkt på skärmen där målet ska stå
  // backas från siktpunkten tills den når höjden.
  const kameraVid = (x, y, hojd, ut) => {
    const sx = (vy.ax - W / 2) / vy.f, sy = -(vy.ay - hy) / vy.f;
    const rx = FWD[0] + sx * RIGHT[0] + sy * UP[0], ry = FWD[1] + sx * RIGHT[1] + sy * UP[1], rz = FWD[2] + sy * UP[2];
    const s = hojd / -rz;
    ut[0] = x - s * rx; ut[1] = y - s * ry; ut[2] = hojd;
    return ut;
  };
  const kamera = () => {
    const gunga = st.orbit, a = Math.sin(t * 0.33) * 7 * gunga + st.lx, b = Math.sin(t * 0.21) * 2.5 * gunga + st.ly;
    kameraVid(st.x, st.y, (vy.hojd + st.sc * 60) * (1 + st.lyft), cam);
    cam[0] += RIGHT[0] * a; cam[1] += RIGHT[1] * a; cam[2] += b;
  };
  const skarmFran = (c, x, y, z) => {
    const dx = x - c[0], dy = y - c[1], dz = z - c[2], w = dx * FWD[0] + dy * FWD[1] + dz * FWD[2];
    if (w < 1) return null;
    return [W / 2 + (vy.f * (dx * RIGHT[0] + dy * RIGHT[1])) / w, hy - (vy.f * (dx * UP[0] + dy * UP[1] + dz * UP[2])) / w, w];
  };
  const skarm = (x, y, z) => skarmFran(cam, x, y, z);
  // Syns ett hus på den här punkten på skärmen så att en nål får plats på det? Inte för nära kanterna,
  // inte uppe under texten och inte nedanför nederkanten.
  const trygg = (p, slack = 0) => {
    if (!p) return false;
    const kant = (W < 600 ? 44 : 70) - slack;
    return p[0] > kant && p[0] < W - kant && p[1] > vy.topp + 60 - slack && p[1] < (vy.botten || H) - 10 + slack;
  };
  // Rutorna som behövs kring ett mål: när kameran kommer flygande högt, när den landar efter ett klipp och när den är framme.
  const runtom = (x, y) => {
    for (const [fore, lyft] of [[0, LYFT.tak], [LANDA.fore, LANDA.lyft], [0, 0]]) {
      const c = kameraVid(x - FRAM[0] * fore, y - FRAM[1] * fore, vy.hojd * (1 + lyft), tmp);
      kring(c[0], c[1], begar, lyft);
    }
  };

  const rita = (m, typ) => {
    if (!m || !m.n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 12);
    gl.drawArrays(typ, 0, m.n);
  };
  const draw = () => {
    kamera();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!grund) return;
    const nara = 4, bort = 4000, dim = DIMMA();
    gl.uniform3f(loc.uCam, cam[0], cam[1], cam[2]);
    gl.uniform3f(loc.uRight, RIGHT[0], RIGHT[1], RIGHT[2]);
    gl.uniform3f(loc.uUp, UP[0], UP[1], UP[2]);
    gl.uniform3f(loc.uFwd, FWD[0], FWD[1], FWD[2]);
    gl.uniform4f(loc.uK, (2 * vy.f) / W, (2 * vy.f) / H, 0, 1 - (2 * hy) / H);
    gl.uniform3f(loc.uTopp, (vy.topp - 6) * dpr, 44 * dpr, canvas.height);
    gl.uniform2f(loc.uZ, (bort + nara) / (bort - nara), (-2 * bort * nara) / (bort - nara));
    gl.uniform1f(loc.uVit, st.vit);
    const synliga = [];
    bildnr++;
    kring(cam[0], cam[1], (key) => { const r = rutor.get(key); if (r && !r.laddar) { r.sedd = bildnr; synliga.push(r); } else begar(key); });
    pump();
    // marken: hav, land, grönt och vägar ligger i samma plan och ritas i tur och ordning utan djupprov
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniform2f(loc.uFog, dim[0] * 0.8, dim[1]);
    gl.uniform3f(loc.uOff, Math.round(cam[0]), Math.round(cam[1]), 0); // havet följer med kameran
    rita(hav, gl.TRIANGLES);
    gl.uniform3f(loc.uOff, 0, 0, 0);
    rita(land, gl.TRIANGLES);
    for (const r of synliga) rita(r.mark, gl.TRIANGLES);
    gl.uniform2f(loc.uFog, dim[0] * 0.5, dim[1] * 0.8);
    for (const r of synliga) rita(r.marklinjer, gl.LINES);
    rita(kust, gl.LINES);
    // husen
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.uniform2f(loc.uFog, dim[0], dim[1]);
    for (const r of synliga) rita(r.ytor, gl.TRIANGLES);
    gl.uniform2f(loc.uFog, dim[0] * 1.6, dim[1] * 1.3); // färgen syns på längre håll än tuschet
    rita(hl, gl.TRIANGLES);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(false);
    gl.uniform2f(loc.uFog, dim[0] * 0.45, dim[1] * 0.72); // linjerna tonar ut tidigare, annars gryr det långt bort
    for (const r of synliga) rita(r.linjer, gl.LINES);
    gl.uniform2f(loc.uFog, dim[0], dim[1] * 1.3);
    rita(hlLinjer, gl.LINES);
    gl.depthMask(true);
    if (onFrame) onFrame();
    if (!klarSagt && synliga.length && !ko.length && !hamtar && !bygg.length) { klarSagt = true; if (onKlar) onKlar(); }
  };

  let prov = 0, provMs = 0;
  const frame = (now) => {
    raf = 0;
    if (dead || lost) return;
    const dt = Math.min(0.12, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = false;
    if (bygg.length) { const [key, d] = bygg.shift(); byggRuta(key, d); moving = true; } // en ruta per bild, så att det inte hackar
    const ease = (cur, to, k) => {
      if (cur === to) return to;
      const n = cur + (to - cur) * (1 - Math.exp(-dt * k));
      if (Math.abs(to - n) < 0.0005) return to;
      moving = true;
      return n;
    };
    // Klipp: vid långa hopp bleks bilden till papper, kameran flyttas och bilden tonas in igen.
    if (st.klipp) {
      st.vit = Math.min(1, st.vit + dt / 0.2);
      // medan bilden bleks glider kameran ut farten den hade, i stället för att kasta sig mot det nya målet
      const broms = Math.exp(-dt * 5);
      st.x += st.vx * dt; st.y += st.vy * dt; st.vx *= broms; st.vy *= broms;
      if (st.vit >= 1) { st.x = st.klipp[0]; st.y = st.klipp[1]; st.vx = st.vy = 0; st.lyft = LANDA.lyft; st.lv = 0; st.klipp = null; }
      moving = true;
    } else {
      if (st.vit > 0) { st.vit = Math.max(0, st.vit - dt / 0.38); moving = true; }
      // Flygningen räknas i korta steg, så att den tar lika lång tid på en långsam telefon som på en snabb dator.
      for (let n = Math.ceil(dt / 0.02), h = dt / n, i = 0; i < n; i++) {
        // en dämpad fjäder mot målet, så att kameran varken rycker igång eller tvärstannar
        const om = 2, fx = st.tx - st.x, fy = st.ty - st.y;
        if (Math.abs(fx) + Math.abs(fy) > 0.05 || Math.abs(st.vx) + Math.abs(st.vy) > 0.05) {
          st.vx += (om * om * fx - 2 * om * st.vx) * h; st.vy += (om * om * fy - 2 * om * st.vy) * h;
          st.x += st.vx * h; st.y += st.vy * h;
          moving = true;
        }
        // lyftet följer hur långt det är kvar, mjukt åt båda håll
        const lm = Math.min(LYFT.tak, Math.max(0, Math.hypot(fx, fy) - LYFT.fri) / LYFT.per);
        if (Math.abs(lm - st.lyft) > 0.0005 || Math.abs(st.lv) > 0.0005) {
          st.lv += (LYFT.k * LYFT.k * (lm - st.lyft) - 2 * LYFT.k * st.lv) * h;
          st.lyft = Math.max(0, st.lyft + st.lv * h);
          moving = true;
        } else { st.lyft = lm; st.lv = 0; }
      }
    }
    st.lx = ease(st.lx, st.lxTo, 3); st.ly = ease(st.ly, st.lyTo, 3); st.sc = ease(st.sc, st.scTo, 8);
    const lively = moving;
    st.orbit = ease(st.orbit, st.orbitTo, 1.1);
    if (st.orbit > 0) { t += dt; if (st.orbitTo > 0) moving = true; }
    if (dirty || lively || now - drawn > 30) {
      const t0 = performance.now();
      draw();
      drawn = now; dirty = false;
      if (!lugn && klarSagt && prov < 50) {
        gl.finish(); provMs += performance.now() - t0;
        if (++prov === 50 && provMs / 50 > 26) { lugn = true; canvas.dataset.lugn = "1"; measure(); }
      }
    }
    if ((moving || ko.length || hamtar || bygg.length) && seen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (raf || dead || lost || !seen || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(() => { measure(); kick(); });
  ro.observe(media);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; kick(); }, { rootMargin: "80px" });
  io.observe(media);
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  // Tappar webbläsaren grafikminnet stannar staden. Sidan säger till, så att den tomma ytan kan döljas.
  const onLost = (e) => { e.preventDefault(); lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; if (onTappad) onTappad(); };
  canvas.addEventListener("webglcontextlost", onLost);

  fetch(bas + "grund.json").then((r) => r.json()).then((g) => {
    if (dead) return;
    grund = g; finns = new Set(g.rutor);
    const s = g.s, m = byggare(), k = byggare(), h = byggare();
    for (const y of g.land) for (const i of y.t) m.v(y.p[2 * i] * s, -y.p[2 * i + 1] * s, 0, PAPPER);
    for (const p of g.kust) for (let i = 0; i + 3 < p.length; i += 2) { k.v(p[i] * s, -p[i + 1] * s, 0, TUSCH); k.v(p[i + 2] * s, -p[i + 3] * s, 0, TUSCH); }
    const B = 5000; for (const [x, y] of [[-B, -B], [B, -B], [B, B], [-B, -B], [B, B], [-B, B]]) h.v(x, y, 0, HAV);
    land = buffert(m.klar()); kust = buffert(k.klar()); hav = buffert(h.klar());
    dirty = true; kick();
  }).catch(() => {});

  rikta();
  measure();
  draw();

  return {
    // layouten: brännvidd, horisont, var målet står på skärmen och kamerans höjd
    bild(v) { vy = { ...vy, ...v }; rikta(); dirty = true; kick(); },
    // husen som ska ha färg: [{ id, x, y }]
    ledigt(lista) { lediga = lista; markerade = new Map(); markera(); dirty = true; kick(); },
    // flyg mot en punkt på marken. Kameran flyger om huset kommer i bild när den har hunnit en bit på väg och stigit.
    // Annars klipps det: bilden bleks, kameran flyttas och bilden tonas in.
    mal(x, y, direkt = false) {
      st.tx = x; st.ty = y;
      if (!st.satt || direkt) { st.x = x; st.y = y; st.vx = st.vy = 0; st.lyft = st.lv = 0; st.klipp = null; st.satt = true; }
      else {
        const c = kameraVid(st.x + (x - st.x) * 0.6, st.y + (y - st.y) * 0.6, vy.hojd * (1 + LYFT.tak), tmp);
        const flyg = Math.hypot(x - st.x, y - st.y) < LANGST && trygg(skarmFran(c, x, y, 12));
        st.klipp = flyg ? null : [x - FRAM[0] * LANDA.fore, y - FRAM[1] * LANDA.fore];
      }
      if (grund) { runtom(x, y); pump(); }
      kick();
    },
    // ladda rutorna kring en punkt i förväg
    forbered(x, y) { if (grund) { runtom(x, y); pump(); kick(); } },
    // Var nålen för en ledig lägenhet ska stå på skärmen, och om den får plats där: [x, y, syns].
    // Den står på husets tak. Är huset inte hittat än står den på lägenhetens koordinat (x, y).
    nal(id, x, y, slack = 0) {
      const h = markerade.get(id), p = h && h.c ? skarm(h.c[0], h.c[1], h.h) : skarm(x, y, 10);
      if (!p) return null;
      return [p[0], Math.max(p[1], vy.topp + 100), st.vit < 0.3 && trygg(p, slack)]; // aldrig så högt att den täcker texten
    },
    orbit(on) { st.orbitTo = on ? 1 : 0; kick(); },
    tilt(x, y) { st.lxTo = x; st.lyTo = y; kick(); },
    scroll(y) { st.scTo = y; kick(); },
    snap() { st.orbit = st.orbitTo; st.lx = st.lxTo; st.ly = st.lyTo; st.sc = st.scTo; st.x = st.tx; st.y = st.ty; st.vx = st.vy = 0; st.lyft = st.lv = 0; st.vit = 0; st.klipp = null; if (!dead && !lost) draw(); },
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      const ext = gl.getExtension("WEBGL_lose_context");
      if (ext) ext.loseContext();
    },
  };
}
