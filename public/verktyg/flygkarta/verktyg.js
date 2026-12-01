// verktyg.js: gör Lediqs flygkarta. Hämtar Lantmäteriets flygfoton över Helsingborg direkt till den här webbläsaren,
// tecknar dem i tusch med en linjemodell som körs på datorns grafikkort, och skär teckningen i kartrutor.
//
// Flygfotona lämnar aldrig datorn: de hämtas hit, sparas i webbläsarens egen lagring och bearbetas här.
// Det som sparas ut är bara de färdiga rutorna (teckningen, och fotot i lägre upplösning för färgfläckarna).
//
//   plan.json     vilka rutor som ska göras (se brand/flygkarta/plan.py)
//   cog.js        läser fotofilerna bit för bit
//   arbetare.js   kör linjemodellen (linje.onnx)
import { oppna } from "./cog.js";

export const VERSION = "2026-12-01b";
const K = 128;                      // marginal runt varje block som tecknas, i bildpunkter. Den skärs bort efteråt.
const BLOCKPX = 1024;               // ett block är 1024 x 1024 bildpunkter som tecknas på en gång och sedan skärs i rutor
const TUSCH = { gain: 1.5, lavering: 0.7, k: 0.88 };
const KVAL = { t: 0.34, f: 0.5 };   // WebP-kvalitet för teckning och färg
const DELSTORLEK = 23e6;            // största storlek på en zip-fil som sparas ut

const fraga = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const vanta = (ms) => new Promise((r) => setTimeout(r, ms));
const tid = () => new Date().toLocaleTimeString("sv-SE");
export const logga = (text, klass) => {
  const rad = document.createElement("div");
  if (klass) rad.className = klass;
  rad.textContent = tid() + "  " + text;
  $("logg").prepend(rad);
};
class Avbruten extends Error {}
class Nekad extends Error {}

// ---- hämtning ----
let auth = "", avbryt = new AbortController();
const stat = { byte: 0, fragor: 0, ursparat: 0 };
const ko = { igang: 0, vantar: [] };
const tur = async (fn) => {
  if (ko.igang >= 4) await new Promise((r) => ko.vantar.push(r));
  ko.igang++;
  try { return await fn(); } finally { ko.igang--; const n = ko.vantar.shift(); if (n) n(); }
};
const hamta = (url, a, b) => tur(async () => {
  for (let forsok = 0; ; forsok++) {
    if (avbryt.signal.aborted) throw new Avbruten();
    let r;
    try {
      r = await fetch(url, { headers: auth ? { Range: `bytes=${a}-${b}`, Authorization: auth } : { Range: `bytes=${a}-${b}` }, cache: "no-store", signal: avbryt.signal });
    } catch (e) {
      if (avbryt.signal.aborted) throw new Avbruten();
      if (forsok < 3) { await vanta(1500 * (forsok + 1)); continue; }
      throw new Error("Når inte Lantmäteriets server. Kontrollera nätet och försök igen.");
    }
    if (r.status === 401 || r.status === 403) throw new Nekad(String(r.status));
    if (r.status === 429 || r.status >= 500) {
      if (forsok < 4) { await vanta(3000 * (forsok + 1)); continue; }
      throw new Error("Lantmäteriets server svarar " + r.status + ". Försök igen om en stund.");
    }
    if (r.status === 200 && Number(r.headers.get("content-length") || 0) > 4 * (b - a + 1)) { try { await r.body.cancel(); } catch (e) {} throw new Error("Servern skickar hela filen i stället för en bit av den"); }
    if (r.status !== 206 && r.status !== 200) throw new Error("Oväntat svar från servern: " + r.status);
    const buf = await r.arrayBuffer();
    stat.byte += buf.byteLength; stat.fragor++;
    return buf;
  }
});

// Fotona sparas i webbläsarens lagring, så att teckningen kan göras om utan att något hämtas igen.
let lager = null;
const oppnaLager = async () => {
  try {
    const c = await caches.open("lediq-flygfoto-1");
    const adr = (k) => "/_flygfoto/" + encodeURIComponent(k);
    lager = {
      las: async (k) => { const r = await c.match(adr(k)); if (!r) return null; stat.ursparat++; return r.arrayBuffer(); },
      spara: async (k, buf) => { try { await c.put(adr(k), new Response(buf)); } catch (e) {} },
    };
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) { lager = null; }
};

// ---- bildräkning ----
// Krymper en bild med medelvärde över ytan: varje ny punkt täcker steg gamla punkter.
function skala(src, sb, sh, x0, y0, steg, n) {
  const vikter = (start, storlek) => {
    const T = Math.ceil(steg) + 1, forst = new Int32Array(n), w = new Float32Array(n * T);
    for (let i = 0; i < n; i++) {
      const a = start + i * steg, b = a + steg, i0 = Math.floor(a);
      forst[i] = i0;
      for (let j = 0; j < T; j++) w[i * T + j] = Math.max(0, Math.min(b, i0 + j + 1) - Math.max(a, i0 + j)) / steg;
    }
    return { T, forst, w, storlek };
  };
  const vx = vikter(x0, sb), vy = vikter(y0, sh), tmp = new Float32Array(n * sh * 3), ut = new Uint8Array(n * n * 3);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < vx.T; j++) {
        const w = vx.w[x * vx.T + j];
        if (!w) continue;
        const o = (y * sb + Math.max(0, Math.min(sb - 1, vx.forst[x] + j))) * 3;
        r += src[o] * w; g += src[o + 1] * w; b += src[o + 2] * w;
      }
      const o = (y * n + x) * 3;
      tmp[o] = r; tmp[o + 1] = g; tmp[o + 2] = b;
    }
  }
  // lodrätt: summera rad för rad till en egen buffert
  const sum = new Float32Array(n * 3);
  for (let y = 0; y < n; y++) {
    sum.fill(0);
    for (let j = 0; j < vy.T; j++) {
      const w = vy.w[y * vy.T + j];
      if (!w) continue;
      const rad = Math.max(0, Math.min(sh - 1, vy.forst[y] + j)) * n * 3;
      for (let i = 0; i < n * 3; i++) sum[i] += tmp[rad + i] * w;
    }
    const o = y * n * 3;
    for (let i = 0; i < n * 3; i++) ut[o + i] = Math.max(0, Math.min(255, Math.round(sum[i])));
  }
  return ut;
}
const sstep = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LYFT = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 0.62));
const GAUSS = (() => { const s = 2.5, r = 10, k = new Float32Array(2 * r + 1); let sum = 0; for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * s * s)); sum += k[i + r]; } return k.map((v) => v / sum); })();
// Teckningen: tuschlinjer och en svag lavering i skuggor och mörka tak. Samma räkning som brand/stad.py gör för startsidans bild.
function tusch(rgb, la, n) {
  const ton = new Float32Array(n * n), tmp = new Float32Array(n * n), ut = new Uint8Array(n * n), R = 10;
  for (let i = 0, o = 0; i < n * n; i++, o += 3) ton[i] = LYFT[Math.round(0.299 * rgb[o] + 0.587 * rgb[o + 1] + 0.114 * rgb[o + 2])];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -R; j <= R; j++) s += ton[y * n + Math.max(0, Math.min(n - 1, x + j))] * GAUSS[j + R]; tmp[y * n + x] = s; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -R; j <= R; j++) s += tmp[Math.max(0, Math.min(n - 1, y + j)) * n + x] * GAUSS[j + R]; ton[y * n + x] = s; }
  for (let i = 0; i < n * n; i++) {
    const t = ton[i], w = 0.10 * (1 - sstep(t, 0.65, 0.71)) + 0.16 * (1 - sstep(t, 0.49, 0.55)) + 0.16 * (1 - sstep(t, 0.33, 0.39));
    const ink = Math.max(0, Math.min(1, (1 - la[i]) * TUSCH.gain));
    let L = 1 - 0.21 * w * TUSCH.lavering;
    L += (0.08 - L) * ink;
    ut[i] = Math.round(255 * Math.max(0, Math.min(1, 1 - (1 - L) * TUSCH.k)));
  }
  return ut;
}
const FARGLYFT = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 0.78));
function farg(rgb, n) {
  const ut = new Uint8Array(n * n * 3);
  for (let o = 0; o < n * n * 3; o += 3) {
    const r = FARGLYFT[rgb[o]], g = FARGLYFT[rgb[o + 1]], b = FARGLYFT[rgb[o + 2]], gra = 0.299 * r + 0.587 * g + 0.114 * b;
    ut[o] = Math.round(255 * Math.max(0, Math.min(1, gra + (r - gra) * 1.16)));
    ut[o + 1] = Math.round(255 * Math.max(0, Math.min(1, gra + (g - gra) * 1.16)));
    ut[o + 2] = Math.round(255 * Math.max(0, Math.min(1, gra + (b - gra) * 1.16)));
  }
  return ut;
}
// En ruta (512 x 512) ur en större bild, som WebP.
async function somWebp(bild, bredd, kanaler, x0, y0, ruta, kval) {
  const im = new ImageData(ruta, ruta), d = im.data;
  for (let y = 0; y < ruta; y++) {
    let o = y * ruta * 4, q = ((y0 + y) * bredd + x0) * kanaler;
    if (kanaler === 1) for (let x = 0; x < ruta; x++, o += 4, q++) { d[o] = d[o + 1] = d[o + 2] = bild[q]; d[o + 3] = 255; }
    else for (let x = 0; x < ruta; x++, o += 4, q += 3) { d[o] = bild[q]; d[o + 1] = bild[q + 1]; d[o + 2] = bild[q + 2]; d[o + 3] = 255; }
  }
  const c = new OffscreenCanvas(ruta, ruta);
  c.getContext("2d").putImageData(im, 0, 0);
  return c.convertToBlob({ type: "image/webp", quality: kval });
}

// ---- zip (utan komprimering: rutorna är redan packade) ----
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(filer) { // [{ namn, blob, crc, storlek }]
  const delar = [], katalog = [], enc = new TextEncoder();
  let pos = 0;
  for (const f of filer) {
    const namn = enc.encode(f.namn), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x5821, true);
    h.setUint32(14, f.crc, true); h.setUint32(18, f.storlek, true); h.setUint32(22, f.storlek, true); h.setUint16(26, namn.length, true);
    delar.push(h.buffer, namn, f.blob);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(14, 0x5821, true);
    c.setUint32(16, f.crc, true); c.setUint32(20, f.storlek, true); c.setUint32(24, f.storlek, true); c.setUint16(28, namn.length, true); c.setUint32(42, pos, true);
    katalog.push(c.buffer, namn);
    pos += 30 + namn.length + f.storlek;
  }
  const kl = katalog.reduce((s, b) => s + b.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, filer.length, true); e.setUint16(10, filer.length, true); e.setUint32(12, kl, true); e.setUint32(16, pos, true);
  return new Blob([...delar, ...katalog, e.buffer], { type: "application/zip" });
}

// ---- linjemodellen ----
function tecknare() {
  const prov = fraga.get("tecknare"); // bara för utveckling: en server som kör samma modell
  if (prov) return { vag: "provserver", starta: async () => "provserver", rita: async (data, n) => new Float32Array(await (await fetch(prov + "?n=" + n, { method: "POST", body: data })).arrayBuffer()), sluta() {} };
  const w = new Worker(new URL("./arbetare.js", import.meta.url), { type: "module" }), vantar = new Map();
  let nr = 0, dod = null;
  w.onmessage = (e) => { const v = vantar.get(e.data.id); if (!v) return; vantar.delete(e.data.id); if (e.data.fel) v[1](new Error(e.data.fel)); else v[0](e.data); };
  w.onerror = (e) => { dod = new Error("Linjemodellen gick inte att starta (" + (e.message || "okänt fel") + ")"); for (const v of vantar.values()) v[1](dod); vantar.clear(); };
  const fraga_ = (m, flytta) => new Promise((ok, fel) => { if (dod) return fel(dod); m.id = ++nr; vantar.set(m.id, [ok, fel]); w.postMessage(m, flytta || []); });
  return {
    starta: async () => (await fraga_({ typ: "starta", modell: new URL("./linje.onnx", import.meta.url).href })).vag,
    rita: async (data, n) => (await fraga_({ typ: "rita", data, n }, [data.buffer])).data,
    sluta: () => w.terminate(),
  };
}

// ---- utdata: rutorna sparas i webbläsarens filutrymme medan körningen pågår ----
let mapp = null, klara = new Map(); // namn -> { crc, storlek }
const oppnaUt = async (nystart) => {
  const rot = await navigator.storage.getDirectory();
  if (nystart) { try { await rot.removeEntry("lediq-karta", { recursive: true }); } catch (e) {} }
  mapp = await rot.getDirectoryHandle("lediq-karta", { create: true });
  klara = new Map();
  try {
    const m = JSON.parse(await (await (await mapp.getFileHandle("_klart.json")).getFile()).text());
    if (m.version === VERSION && m.plan === planNamn) klara = new Map(m.filer);
  } catch (e) {}
};
const sparaLista = async () => {
  const w = await (await mapp.getFileHandle("_klart.json", { create: true })).createWritable();
  await w.write(JSON.stringify({ version: VERSION, plan: planNamn, filer: [...klara] })); await w.close();
};
const sparaFil = async (namn, blob) => {
  const u8 = new Uint8Array(await blob.arrayBuffer());
  const w = await (await mapp.getFileHandle(namn.replace(/\//g, "_"), { create: true })).createWritable();
  await w.write(u8); await w.close();
  klara.set(namn, { crc: crc32(u8), storlek: u8.length });
};

// ---- planen och fotona ----
let plan = null, planNamn = "", foton = [];
const filer = new Map();
const fil = (f) => { if (!filer.has(f.id)) filer.set(f.id, oppna(f.url, hamta, lager)); return filer.get(f.id); };
const sokFoton = async () => {
  if (plan.foton) return plan.foton; // utveckling: fotona står direkt i planen
  const ut = [];
  let adr = `${plan.stac}/search?collections=${encodeURIComponent(plan.samling)}&bbox=${plan.bbox.join(",")}&limit=200`;
  for (let sida = 0; adr && sida < 20; sida++) {
    const r = await fetch(adr, { signal: avbryt.signal });
    if (!r.ok) throw new Error("Lantmäteriets sökning svarade " + r.status);
    const j = await r.json();
    for (const f of j.features || []) {
      const d = f.assets && f.assets.data;
      if (!d || !d["proj:bbox"]) continue;
      const [e0, n0, e1, n1] = d["proj:bbox"];
      ut.push({ id: f.id, url: d.href, e0, n0, e1, n1 });
    }
    const nasta = (j.links || []).find((l) => l.rel === "next");
    adr = nasta && nasta.href !== adr ? nasta.href : null;
  }
  return ut;
};
// Fotot över ett fönster på marken: n x n punkter med mpp meter per punkt, från nordvästra hörnet (E, N). Ger null om inget foto täcker det.
async function fotoFonster(mpp, E, N, n) {
  const E1 = E + n * mpp, N0 = N - n * mpp;
  const berorda = foton.filter((f) => f.e0 < E1 && f.e1 > E && f.n0 < N && f.n1 > N0);
  if (!berorda.length) return null;
  const ref = berorda[0], c0 = await fil(ref);
  // den upplösning i filen som ligger närmast under den vi vill ha, så att bilden krymps och aldrig förstoras
  let nr = 0;
  c0.sidor.forEach((s, i) => { const p = (ref.e1 - ref.e0) / s.bredd; if (p <= mpp * 1.0001 && p > (ref.e1 - ref.e0) / c0.sidor[nr].bredd) nr = i; });
  const p = (ref.e1 - ref.e0) / c0.sidor[nr].bredd;
  const sx0 = Math.floor((E - ref.e0) / p) - 2, sy0 = Math.floor((ref.n1 - N) / p) - 2, sb = Math.ceil((E1 - ref.e0) / p) + 2 - sx0, sh = Math.ceil((ref.n1 - N0) / p) + 2 - sy0;
  const src = new Uint8Array(sb * sh * 3).fill(255);
  let tackt = 0;
  await Promise.all(berorda.map(async (f) => {
    const c = await fil(f), s = c.sidor[nr];
    if (!s || Math.abs((f.e1 - f.e0) / s.bredd - p) > 1e-6) throw new Error("Fotot " + f.id + " har en annan indelning än de andra");
    tackt += await c.fonster(nr, sx0 - Math.round((f.e0 - ref.e0) / p), sy0 - Math.round((ref.n1 - f.n1) / p), sb, sh, src, sb, 0, 0);
  }));
  if (!tackt) return null;
  return skala(src, sb, sh, (E - ref.e0) / p - sx0, (ref.n1 - N) / p - sy0, mpp / p, n);
}

// ---- körningen ----
const visa = { senaste: null };
function forhandsvisa(L, rgb, n) {
  const c = $("prov"), s = 384, g = c.getContext("2d"), im = g.createImageData(s * 2, s), steg = n / s;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const q = Math.floor(y * steg) * n + Math.floor(x * steg), o = (y * s * 2 + x) * 4, o2 = o + s * 4;
    im.data[o] = im.data[o + 1] = im.data[o + 2] = L[q]; im.data[o + 3] = 255;
    const l = L[q] / 255; im.data[o2] = rgb[q * 3] * (0.4 + 0.6 * l); im.data[o2 + 1] = rgb[q * 3 + 1] * (0.4 + 0.6 * l); im.data[o2 + 2] = rgb[q * 3 + 2] * (0.4 + 0.6 * l); im.data[o2 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  c.classList.add("visad");
}
async function kor() {
  const t0 = performance.now();
  avbryt = new AbortController();
  stat.byte = stat.fragor = stat.ursparat = 0;
  const anv = $("anv").value.trim(), losen = $("losen").value;
  auth = anv ? "Basic " + btoa(String.fromCharCode(...new TextEncoder().encode(anv + ":" + losen))) : "";
  planNamn = fraga.get("plan") || "plan.json";
  plan = await (await fetch(new URL(planNamn, import.meta.url), { cache: "no-store" })).json();
  await oppnaLager();
  await oppnaUt(fraga.has("nystart"));
  const S = plan.ruta, B = BLOCKPX / S, n = BLOCKPX + 2 * K;
  if (!Number.isInteger(B)) throw new Error("Planens rutstorlek går inte jämnt upp i ett block");
  // blocken, grövsta nivån först. Inom varje nivå tas de närmast stadens mitt först, så att provbilden kommer tidigt.
  const block = [];
  for (let z = plan.nivaer - 1; z >= 0; z--) {
    const m = new Map();
    const bi = (v) => Math.floor(v / B);
    for (const [x, y] of plan.t[z] || []) { const k = bi(x) + "_" + bi(y); if (!m.has(k)) m.set(k, { z, bx: bi(x), by: bi(y), t: [], f: [] }); m.get(k).t.push([x, y]); }
    for (const [x, y] of (plan.f && plan.f[z]) || []) { const k = bi(x) + "_" + bi(y); if (m.has(k)) m.get(k).f.push([x, y]); }
    const sida = BLOCKPX * plan.m0 * 2 ** z, mitt = plan.mitt || plan.origo;
    const lista = [...m.values()].map((b) => ({ ...b, d: Math.hypot(plan.origo[0] + (b.bx + 0.5) * sida - mitt[0], plan.origo[1] - (b.by + 0.5) * sida - mitt[1]) })).sort((a, b) => a.d - b.d);
    block.push(...lista);
  }
  if (fraga.has("prov")) { const antal = Number(fraga.get("prov")) || 3; const per = {}; for (let i = block.length - 1; i >= 0; i--) { const z = block[i].z; per[z] = (per[z] || 0) + 1; } const sedda = {}; for (let i = 0; i < block.length; i++) { const z = block[i].z; sedda[z] = (sedda[z] || 0) + 1; if (sedda[z] > antal) block[i] = null; } }
  const alla = block.filter(Boolean), namn = (b) => [...b.t.map(([x, y]) => `t/${b.z}/${x}_${y}.webp`), ...b.f.map(([x, y]) => `f/${b.z}/${x}_${y}.webp`)];
  const kvar = alla.filter((b) => namn(b).some((f) => !klara.has(f)));
  logga(`Planen har ${alla.reduce((s, b) => s + b.t.length, 0)} rutor i ${alla.length} block. ${alla.length - kvar.length} block är redan klara.`);
  $("stapel").max = alla.length; $("stapel").value = alla.length - kvar.length;

  let tk = null;
  if (kvar.length) {
    foton = await sokFoton();
    logga(`Lantmäteriet har ${foton.length} flygfoton över området.`);
    if (!foton.length) throw new Error("Hittar inga flygfoton över området");
    const forsta = await fil(foton.find((f) => { const m = plan.mitt || plan.origo; return f.e0 <= m[0] && f.e1 > m[0] && f.n0 <= m[1] && f.n1 > m[1]; }) || foton[0]);
    logga("Fotofilerna: " + forsta.beskriv());
    $("lage").textContent = "Startar linjemodellen …";
    tk = tecknare();
    logga("Linjemodellen körs med " + (await tk.starta()) + ".");
  }
  let gjorda = 0, tomma = 0, tidTeckna = 0;
  const forbered = async (b) => {
    const mpp = plan.m0 * 2 ** b.z, sida = BLOCKPX * mpp;
    const rgb = await fotoFonster(mpp, plan.origo[0] + b.bx * sida - K * mpp, plan.origo[1] - b.by * sida + K * mpp, n);
    if (!rgb) return null;
    const data = new Float32Array(3 * n * n);
    for (let i = 0, o = 0; i < n * n; i++, o += 3) { data[i] = rgb[o] / 255; data[n * n + i] = rgb[o + 1] / 255; data[2 * n * n + i] = rgb[o + 2] / 255; }
    return { rgb, data };
  };
  // Hämtningen ligger två block före teckningen, så att grafikkortet aldrig står och väntar på nätet.
  const forberedda = new Map(), FORE = 3;
  for (let i = 0; i < kvar.length; i++) {
    if (avbryt.signal.aborted) throw new Avbruten();
    for (let j = i; j < Math.min(kvar.length, i + FORE); j++) if (!forberedda.has(j)) { const p = forbered(kvar[j]); p.catch(() => {}); forberedda.set(j, p); }
    const b = kvar[i], f = await forberedda.get(i);
    forberedda.delete(i);
    if (!f) { tomma++; for (const fn of namn(b)) klara.set(fn, { crc: 0, storlek: 0, tom: true }); }
    else {
      const t1 = performance.now(), la = await tk.rita(f.data, n);
      tidTeckna += performance.now() - t1;
      if (la.length !== n * n) throw new Error("Linjemodellen gav fel storlek på bilden");
      const L = tusch(f.rgb, la, n), fa = b.f.length ? farg(f.rgb, n) : null;
      for (const [x, y] of b.t) await sparaFil(`t/${b.z}/${x}_${y}.webp`, await somWebp(L, n, 1, K + (x - B * b.bx) * S, K + (y - B * b.by) * S, S, KVAL.t));
      for (const [x, y] of b.f) await sparaFil(`f/${b.z}/${x}_${y}.webp`, await somWebp(fa, n, 3, K + (x - B * b.bx) * S, K + (y - B * b.by) * S, S, KVAL.f));
      if (b.z === 0 || !visa.senaste) { forhandsvisa(L, f.rgb, n); visa.senaste = b; }
    }
    gjorda++;
    if (gjorda % 8 === 0 || i === kvar.length - 1) await sparaLista();
    $("stapel").value = alla.length - kvar.length + gjorda;
    const s = (performance.now() - t0) / 1000, kvarS = (s / gjorda) * (kvar.length - gjorda);
    $("lage").textContent = `Nivå ${b.z}: block ${gjorda} av ${kvar.length}. Hämtat ${(stat.byte / 1048576).toFixed(0)} MB. ` +
      (kvar.length - gjorda ? `Ungefär ${kvarS > 90 ? Math.round(kvarS / 60) + " minuter" : Math.round(kvarS) + " sekunder"} kvar.` : "");
  }
  if (tk) tk.sluta();
  await sparaLista();
  // färdigt: packa rutorna i zip-filer som går att spara
  const ut = [...klara].filter(([, v]) => !v.tom).sort((a, b) => (a[0] < b[0] ? -1 : 1)), index = { origo: plan.origo, m0: plan.m0, ruta: S, nivaer: plan.nivaer, version: VERSION, t: {}, f: {} };
  for (const [fn] of ut) { const [lag, z, r] = fn.replace(".webp", "").split("/"); (index[lag][z] = index[lag][z] || []).push(r.split("_").map(Number)); }
  const ib = new TextEncoder().encode(JSON.stringify(index));
  const delar = [[{ namn: "index.json", blob: new Blob([ib]), crc: crc32(ib), storlek: ib.length }]];
  let storlek = ib.length;
  for (const [fn, v] of ut) {
    if (storlek + v.storlek > DELSTORLEK) { delar.push([]); storlek = 0; }
    delar[delar.length - 1].push({ namn: fn, blob: await (await mapp.getFileHandle(fn.replace(/\//g, "_"))).getFile(), crc: v.crc, storlek: v.storlek });
    storlek += v.storlek + 100;
  }
  const lista = $("filer");
  lista.textContent = "";
  delar.forEach((d, i) => {
    const b = zip(d), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = `lediq-karta-${i + 1}-av-${delar.length}.zip`;
    a.textContent = `Spara del ${i + 1} av ${delar.length} (${(b.size / 1048576).toFixed(1)} MB)`;
    lista.append(a);
  });
  const s = Math.round((performance.now() - t0) / 1000);
  logga(`Klart på ${s > 90 ? Math.round(s / 60) + " minuter" : s + " sekunder"}: ${ut.length} rutor, ${(ut.reduce((a, [, v]) => a + v.storlek, 0) / 1048576).toFixed(1)} MB. ` +
    `Hämtat ${(stat.byte / 1048576).toFixed(0)} MB i ${stat.fragor} frågor, ${stat.ursparat} bitar togs ur sparat. Teckningen tog ${(tidTeckna / 1000 / Math.max(1, gjorda - tomma)).toFixed(1)} s per block.` +
    (tomma ? ` ${tomma} block saknade foto.` : ""), "bra");
  $("lage").textContent = `Klart. Spara de ${delar.length} filerna här nedanför och dra in dem i chatten med Claude.`;
  document.body.dataset.lage = "klart";
}

let igang = false;
async function starta() {
  if (igang) return;
  igang = true;
  document.body.dataset.lage = "kor";
  $("starta").disabled = true; $("stoppa").disabled = false;
  let las = null;
  try { if (navigator.wakeLock) las = await navigator.wakeLock.request("screen"); } catch (e) {}
  try { await kor(); }
  catch (e) {
    document.body.dataset.lage = "fel";
    if (e instanceof Avbruten || (e && e.name === "AbortError")) { logga("Avbrutet. Det som hann bli klart ligger kvar, så nästa körning fortsätter därifrån."); $("lage").textContent = "Avbrutet."; }
    else if (e instanceof Nekad) { logga("Lantmäteriet släppte inte in oss (svar " + e.message + "). Kontrollera användarnamn och lösenord, och att beställningen av Ortofoto Nedladdning är godkänd för kontot.", "fel"); $("lage").textContent = "Inloggningen gick inte igenom."; }
    else { logga("Det gick fel: " + (e && e.message ? e.message : e), "fel"); $("lage").textContent = "Det gick fel. Se loggen nedan."; console.error(e); }
  } finally {
    igang = false;
    $("starta").disabled = false; $("stoppa").disabled = true;
    if (las) las.release().catch(() => {});
  }
}

// Provar bara linjemodellen, utan att hämta något: ritar en påhittad bild och säger hur lång tid det tog.
async function provaModellen() {
  $("prova").disabled = true;
  try {
    const n = BLOCKPX + 2 * K, tk = tecknare(), t0 = performance.now();
    logga("Startar linjemodellen …");
    const vag = await tk.starta(), t1 = performance.now();
    const bild = (m) => { const d = new Float32Array(3 * m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = y * m + x, v = ((x >> 5) + (y >> 5)) & 1 ? 0.78 : 0.3; d[i] = v; d[m * m + i] = v * (0.6 + (0.4 * x) / m); d[2 * m * m + i] = v * (0.6 + (0.4 * y) / m); } return d; };
    const liten = await tk.rita(bild(256), 256);
    let s = 0; for (let i = 0; i < liten.length; i++) s += liten[i];
    const t2 = performance.now(); await tk.rita(bild(n), n); const t3 = performance.now(); await tk.rita(bild(n), n); const t4 = performance.now();
    tk.sluta();
    const svar = `modellprov: ${vag}, start ${((t1 - t0) / 1000).toFixed(1)} s, kontrollsumma ${(s / liten.length).toFixed(5)} (${liten[0].toFixed(4)} ${liten[32896].toFixed(4)} ${liten[65535].toFixed(4)}), ` +
      `första blocket ${((t3 - t2) / 1000).toFixed(2)} s, nästa ${((t4 - t3) / 1000).toFixed(2)} s`;
    logga(svar, "bra");
    document.body.dataset.modellprov = svar;
  } catch (e) { logga("Modellprovet gick fel: " + (e && e.message ? e.message : e), "fel"); document.body.dataset.modellprov = "fel: " + (e && e.message ? e.message : e); }
  $("prova").disabled = false;
}

$("form").addEventListener("submit", (e) => { e.preventDefault(); starta(); });
$("stoppa").addEventListener("click", () => avbryt.abort());
$("prova").addEventListener("click", provaModellen);
$("rensa").addEventListener("click", async () => {
  if (igang) return;
  await caches.delete("lediq-flygfoto-1");
  try { await (await navigator.storage.getDirectory()).removeEntry("lediq-karta", { recursive: true }); } catch (e) {}
  logga("Sparade flygfoton och rutor är borttagna från den här webbläsaren.");
});
$("version").textContent = VERSION;
if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then((e) => { if (e.usage > 5e6) logga(`I webbläsarens lagring ligger ${(e.usage / 1048576).toFixed(0)} MB sedan tidigare.`); }).catch(() => {});
if (fraga.has("auto")) starta();
