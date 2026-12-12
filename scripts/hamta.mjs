// Hämtar lediga lägenheter i Helsingborg från hyresvärdarnas egna sidor och skriver data/annonser.json.
//
// Vad vi tar: fakta (adress, rum, yta, hyra, datum, läge) och länken till värdens annons.
// Bilder: bara från värdar som har sagt ja (bilder: true i src/vardar.mjs). Då noterar vi vilken bild annonssidan själv
// anger som förhandsbild (og:image). Bilden kopieras inte: sajten visar den direkt från värdens server.
// Vad vi inte tar: värdens beskrivande texter och övriga bilder. De finns kvar i värdens annons.
// Vi läser varje värds lista en gång per körning och varje ny annons sida en gång, säger vilka vi är i User-Agent och följer robots.txt.
//
//   node scripts/hamta.mjs            hämtar och skriver filerna
//   node scripts/hamta.mjs --torr     hämtar och skriver ut en sammanfattning, utan att ändra något
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { VARDAR } from "../src/vardar.mjs";
import { ROBOT, ROBOT_TIDIGARE, SAJT } from "../src/sajt.mjs";

const UA = `${ROBOT}/1.0 (+${SAJT}/om/)`;
// Regler i robots.txt som är skrivna för roboten gäller, även om de står under ett namn den hade förut.
const EGET_NAMN = new RegExp([ROBOT, ...ROBOT_TIDIGARE].join("|"), "i");
const UT = "data/annonser.json";
const STATUS = "data/status.json";
const TORR = process.argv.includes("--torr");
const NU = new Date();
const dag = (d) => (d ? String(d).slice(0, 10) : null);
const sov = (ms) => new Promise((r) => setTimeout(r, ms));

// Orter i Helsingborgs kommun. Värdarna har lägenheter i flera kommuner, vi visar bara de här.
const ORTER = new Set(["helsingborg", "ödåkra", "rydebäck", "påarp", "mörarp", "bårslöv", "vallåkra", "gantofta", "hittarp",
  "laröd", "domsten", "allerum", "kattarp", "hasslarp", "fleninge", "råå", "ramlösa", "utvälinge", "välluv"]);

async function hamta(url, { json = false, ms = 45000 } = {}) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: json ? "application/json" : "text/plain,*/*" }, signal: AbortSignal.timeout(ms), redirect: "follow" });
  return { ok: r.ok, status: r.status, url: r.url, typ: r.headers.get("content-type") || "", text: await r.text() };
}

// robots.txt: får vi läsa sökvägen? Saknas filen (eller är den en vanlig webbsida) finns inga regler att följa.
const robotsMinne = new Map();
async function robotsTillater(origin, path) {
  if (!robotsMinne.has(origin)) {
    let t = null;
    try { const r = await hamta(origin + "/robots.txt", { ms: 20000 }); if (r.ok && !/^\s*</.test(r.text) && /text\/plain/i.test(r.typ)) t = r.text; } catch { /* ingen fil, inga regler */ }
    robotsMinne.set(origin, t);
  }
  const text = robotsMinne.get(origin);
  if (text === null) return true;
  const r = { text };
  let aktiv = false, egen = false; const regler = { alla: [], egna: [] };
  for (const rad of r.text.split(/\r?\n/)) {
    const m = rad.replace(/#.*/, "").match(/^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const [, k, v] = m; const key = k.toLowerCase();
    if (key === "user-agent") { aktiv = v === "*"; egen = EGET_NAMN.test(v); }
    else if (key === "disallow" || key === "allow") {
      if (egen) regler.egna.push([key, v]); else if (aktiv) regler.alla.push([key, v]);
    }
  }
  const lista = regler.egna.length ? regler.egna : regler.alla;
  let basta = ["allow", ""];
  for (const [key, v] of lista) if (v && path.startsWith(v) && v.length > basta[1].length) basta = [key, v];
  return basta[0] === "allow";
}

// Korta, sakliga egenskaper. Meningar, priser och erbjudanden hoppar vi över.
const EGENSKAP = /^(inglasad balkong|fransk balkong|balkong|uteplats|terrass|altan|hiss|diskmaskin|tvättmaskin|torktumlare|säkerhetsdörr|badkar|förråd|fiber|bredband|parkett|öppen spis|kakelugn|radhus|vatten ingår|värme ingår|el ingår)$/i;
const egenskaper = (props) => {
  const ut = [];
  for (const p of props || []) {
    const t = String(p.TextWeb || "").trim().replace(/\s+finns$/i, "").replace(/\s+i fastigheten$/i, "");
    if (EGENSKAP.test(t) && !ut.some((x) => x.toLowerCase() === t.toLowerCase())) ut.push(t[0].toUpperCase() + t.slice(1).toLowerCase());
  }
  return ut.slice(0, 6);
};
const har = (props, re) => (props || []).some((p) => re.test(String(p.TextWeb || "")));

// Vitec Arena (tidigare Momentum): samma lista som värdens egen sida "Lediga bostäder" läser in.
async function arena(v) {
  const path = "/rentalobject/Listapartment/published?sortOrder=NEWEST";
  if (!(await robotsTillater(v.host, path))) throw new Error("robots.txt säger nej");
  const r = await hamta(v.host + path, { json: true, ms: 60000 });
  if (!r.ok) throw new Error("svar " + r.status);
  const svar = JSON.parse(r.text);
  if (svar.status !== "success") throw new Error("oväntat svar");
  const rader = typeof svar.data === "string" ? JSON.parse(svar.data) : svar.data;
  const ut = [];
  for (const o of rader) {
    const ort = String(o.Adress3 || "").trim();
    const omr = String(o.AreaName || "").trim();
    if (!ORTER.has(ort.toLowerCase()) && !/^helsingborg\b/i.test(omr)) continue;
    if (o.StateId && o.StateId !== "PUBLISHED") continue;
    if (!o.Adress1 || !o.Cost || !o.DetailsUrl) continue;
    const props = o.ObjectProperties;
    let omrade = omr.replace(/^helsingborg\s*[-–]\s*/i, "");
    if (/^helsingborg$/i.test(omrade)) omrade = "";
    ut.push({
      id: v.kod + "-" + String(o.Id).replace(/[^A-Za-z0-9]+/g, "-"),
      vard: v.id,
      url: v.host + o.DetailsUrl,
      gata: String(o.Adress1).trim().replace(/\s+/g, " "),
      postnr: String(o.Adress2 || "").trim(),
      ort: ort ? ort[0].toUpperCase() + ort.slice(1).toLowerCase() : "Helsingborg",
      omrade,
      rum: +o.NoOfRooms || null,
      m2: o.Size ? Math.round(+o.Size) : null,
      hyra: Math.round(+o.Cost),
      van: Number.isInteger(o.Floor) && o.Floor > 0 ? o.Floor : null,
      byggar: o.YearBuilt > 1800 ? o.YearBuilt : null,
      inflytt: dag(o.MoveInDate || o.AvailableDate),
      upplagd: dag(o.ShowDateStart),
      sista: dag(o.ShowDateEnd),
      lat: o.Latitude ? +(+o.Latitude).toFixed(6) : null,
      lng: o.Longitude ? +(+o.Longitude).toFixed(6) : null,
      // Så hyrs den ut. Helsingborgshem märker Snabbspåret med "Uthyrningsmetod: Ingen kö".
      urval: har(props, /ingen kö/i) ? "snabb" : v.urval,
      student: har(props, /student/i) || /student/i.test(o.ObjectTypeName || "") || undefined,
      senior: har(props, /senior|55\s?\+|65\s?\+|trygghetsbo/i) || undefined,
      max25: har(props, /max\s?25/i) || undefined,
      finns: egenskaper(props),
    });
  }
  return ut;
}
const SYSTEM = { arena };

// Stadsdel för annonser där värden bara skriver "Helsingborg". Slås upp hos OpenStreetMap (Nominatim), högst en gång per plats.
async function stadsdel(h, minne) {
  const key = h.lat.toFixed(4) + "," + h.lng.toFixed(4);
  if (key in minne) return minne[key];
  await sov(1100); // Nominatim tillåter högst ett anrop i sekunden
  try {
    const r = await hamta(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${h.lat}&lon=${h.lng}&zoom=16&accept-language=sv`, { json: true, ms: 20000 });
    const a = r.ok ? JSON.parse(r.text).address || {} : {};
    minne[key] = a.suburb || a.neighbourhood || a.quarter || a.city_district || "";
  } catch { return ""; }
  return minne[key];
}

// Annonsens bild: den som värdens egen annonssida anger som förhandsbild (og:image), alltså den som syns när någon delar länken.
// Svarar { g } med bildens id, null om sidan inte har någon bild och undefined om sidan inte gick att läsa (då provar vi nästa gång).
async function forhandsbild(h, v) {
  if (!(await robotsTillater(v.host, new URL(h.url).pathname))) return null;
  await sov(400);
  let r;
  try { r = await hamta(h.url, { ms: 30000 }); } catch { return undefined; }
  if (!r.ok) return undefined;
  for (const m of r.text.matchAll(/<meta\b[^>]*>/gi)) {
    if (!/property=["']og:image["']/i.test(m[0])) continue;
    const c = m[0].match(/content=["']([^"']+)["']/i);
    if (!c || !/\/Content\/ImageUrl\?/i.test(c[1])) continue; // loggan ligger på en annan adress och hoppas över
    const g = new URL(c[1].replace(/&amp;/g, "&")).searchParams.get("guid");
    if (g && /^[0-9a-f-]{36}$/i.test(g)) return { g: g.toLowerCase() };
  }
  return null;
}

const forr = existsSync(UT) ? JSON.parse(readFileSync(UT, "utf8")) : { hem: [], platser: {} };
const forrHem = new Map((forr.hem || []).map((h) => [h.id, h]));
const platser = { ...(forr.platser || {}) };
const idag = NU.toISOString().slice(0, 10);
const status = { kollad: NU.toISOString(), kallor: {} };
let hem = [];

for (const v of VARDAR) {
  const s = (status.kallor[v.id] = { ok: false, antal: 0 });
  try {
    const nya = await SYSTEM[v.system](v);
    let bilder = 0;
    for (const h of nya) {
      if (!h.omrade && h.lat) h.omrade = await stadsdel(h, platser);
      const f = forrHem.get(h.id);
      h.sedd = f?.sedd || idag; // första dagen vi såg annonsen
      if (v.bilder) {
        // Annonssidan läses en gång, första gången vi ser annonsen.
        if (f && "foto" in f) h.foto = f.foto;
        else { const b = await forhandsbild(h, v); if (b !== undefined) h.foto = b; }
        if (h.foto) bilder++;
      }
    }
    hem.push(...nya); s.ok = true; s.antal = nya.length;
    console.log(`${v.namn}: ${nya.length} lediga i Helsingborg${v.bilder ? `, ${bilder} med bild` : ""}`);
  } catch (e) {
    // Värdens sida svarade inte. Behåll det vi hade, men högst tre dygn.
    const kvar = (forr.hem || []).filter((h) => h.vard === v.id && forr.uppdaterad && NU - new Date(forr.uppdaterad) < 72 * 3600e3);
    hem.push(...kvar); s.antal = kvar.length; s.fel = String(e.message || e);
    console.warn(`${v.namn}: kunde inte hämtas (${s.fel}). Behåller ${kvar.length} sedan tidigare.`);
  }
}

// Annonser där sista dagen har passerat ska inte visas.
hem = hem.filter((h) => !h.sista || h.sista >= idag);
hem.sort((a, b) => (b.upplagd || b.sedd).localeCompare(a.upplagd || a.sedd) || a.hyra - b.hyra || a.id.localeCompare(b.id));

const rena = (x) => JSON.stringify(x);
const andrad = rena(hem) !== rena(forr.hem || []) || Object.keys(forr.omraden || {}).length === 0;
// Områden vi har sett lediga lägenheter i, med ett ungefärligt läge. Områdessidorna finns kvar även när inget är ledigt där.
const omraden = { ...(forr.omraden || {}) };
for (const h of hem) if (h.omrade && h.lat) omraden[h.omrade] = [+h.lat.toFixed(4), +h.lng.toFixed(4)];
const ut = { uppdaterad: andrad || !forr.uppdaterad ? NU.toISOString() : forr.uppdaterad, hem, platser, omraden };
const allaFel = Object.values(status.kallor).every((s) => !s.ok);

if (TORR) {
  console.log(JSON.stringify({ antal: hem.length, andrad, status, exempel: hem.slice(0, 2) }, null, 1));
} else {
  mkdirSync("data", { recursive: true });
  if (andrad || !existsSync(UT)) writeFileSync(UT, JSON.stringify(ut, null, 1) + "\n");
  writeFileSync(STATUS, JSON.stringify(status, null, 1) + "\n");
  console.log(`${hem.length} annonser. ${andrad ? "Ändrat sedan sist." : "Inget nytt."}`);
}
if (allaFel && !hem.length) process.exit(1);
