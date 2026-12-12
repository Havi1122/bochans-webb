// Annonserna och bedömningen av dem.
// Annonserna kommer från värdarnas egna sidor (scripts/hamta.mjs -> data/annonser.json): fakta och länk, inga bilder eller texter.
// Kraven är de som värdarna själva har publicerat (src/vardar.mjs).
import DATA from "../data/annonser.json";
// Läget i siffror (avstånd till Knutpunkten, närmaste station, havet och grönområden). Räknas av build.mjs ur kartdatan
// innan sajten paketeras, se lage() i scripts/karta.mjs.
import LAGE from "../dist/lage.json";
import { VARD, VARDAR } from "./vardar.mjs";
import { netto } from "./skatt.mjs";

export const kr = (n) => n.toLocaleString("sv-SE") + " kr";
export const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/* global __KOLLAD__, __BYGGD__ */
// När värdarnas sidor senast lästes, och dagen sajten byggdes. Sätts av build.mjs.
export const KOLLAD = typeof __KOLLAD__ !== "undefined" ? __KOLLAD__ : DATA.uppdaterad;
export const BYGGD = typeof __BYGGD__ !== "undefined" ? __BYGGD__ : String(DATA.uppdaterad).slice(0, 10);

const MAN = ["jan", "feb", "mars", "april", "maj", "juni", "juli", "aug", "sep", "okt", "nov", "dec"];
export const datum = (iso) => { const [, m, d] = iso.split("-").map(Number); return d + " " + MAN[m - 1]; };
export const idagISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const dagar = (fran, till) => Math.round((Date.parse(till) - Date.parse(fran)) / 864e5);
// Klockslag i svensk tid, oavsett var sidan byggs eller visas.
export const tid = (iso) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${+p.day} ${MAN[+p.month - 1]} kl. ${p.hour}.${p.minute}`;
};

const URVAL_KIND = { snabb: "snabb", ko: "ko", reg: "reg", urval: "urval" };
export const HOMES = DATA.hem.map((h) => {
  const v = VARD[h.vard];
  return {
    id: h.id, vard: h.vard, host: v.namn, url: h.url,
    title: h.gata, area: h.omrade || h.ort, ort: h.ort, postnr: h.postnr, lat: h.lat, lng: h.lng,
    rooms: h.rum, m2: h.m2, rent: h.hyra, van: h.van, byggar: h.byggar,
    inflytt: h.inflytt, upplagd: h.upplagd || h.sedd, sista: h.sista,
    kind: URVAL_KIND[h.urval] || "urval", student: !!h.student, senior: !!h.senior, max25: !!h.max25,
    feat: h.finns || [],
    sedd: h.sedd, m2pris: h.m2 ? Math.round(h.hyra / h.m2) : null,
    lage: LAGE[h.id] || null,
    // Bildens id hos värden. Finns bara när värden har sagt ja till bilder och annonsen har en.
    foto: v.bilder && h.foto ? h.foto.g : null,
    alt: `Tecknad bild av kvarteret runt ${h.gata}, med huset utmärkt`,
  };
});

// Adressen till annonsens bild hos värden, i den storlek vi ber om. Bilden laddas direkt från värdens server.
export const fotoUrl = (h, w, hgt) => `${VARD[h.vard].host}/Content/ImageUrl?guid=${h.foto}&width=${w}&height=${hgt}&crop=True&extension=.jpg`;

// Det som beror på vilken dag det är räknas ut här, så att sidan kan visa rätt även när den byggdes i går.
export const idag = (h, dag) => ({
  ...h,
  fresh: Math.max(0, dagar(h.upplagd, dag)),
  move: !h.inflytt || h.inflytt <= dag ? "omgående" : datum(h.inflytt),
  floor: h.van ? "Våning " + h.van : null,
  kvar: h.sista ? Math.max(0, dagar(dag, h.sista)) : null,
  sistaT: sistaText(h, dag),
});
export const aktuella = (dag) => HOMES.filter((h) => !h.sista || h.sista >= dag).map((h) => idag(h, dag));

// Hur många dagar det är kvar att anmäla intresse: 0 är sista dagen i dag. null om värden inte anger någon sista dag.
export const dagarKvar = (h, dag) => (h.sista ? Math.max(0, dagar(dag, h.sista)) : null);
export const sistaText = (h, dag) => {
  const n = dagarKvar(h, dag);
  if (n === null) return null;
  return n === 0 ? "Sista dagen i dag" : n === 1 ? "Sista dagen i morgon" : n <= 6 ? `Sista dag om ${n} dagar` : "Sista dag " + datum(h.sista);
};
// Avstånd i text: meter under en kilometer, annars kilometer med en decimal.
export const avst = (m) => (m < 1000 ? m + " m" : (m / 1000).toFixed(1).replace(".", ",").replace(",0", "") + " km");
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export { median };
// Medianhyran per kvadratmeter bland de lediga, för varje storlek (4 rum och fler räknas ihop) och för alla.
export const rumKlass = (r) => (r >= 4 ? 4 : r || 0);
export function medianer(list) {
  const per = {};
  for (const h of list) if (h.m2pris) (per[rumKlass(h.rooms)] ||= []).push(h.m2pris);
  const ut = { alla: median(list.filter((h) => h.m2pris).map((h) => h.m2pris)) };
  for (const [k, a] of Object.entries(per)) ut[k] = a.length >= 4 ? median(a) : null;
  return ut;
}
export const RUMNAMN = { 1: "ettor", 2: "tvåor", 3: "treor", 4: "fyror och större" };
// Hyran jämförd med medianen för samma storlek: negativ = billigare.
export function jamfor(h, med) {
  const m = med[rumKlass(h.rooms)] || null;
  if (!m || !h.m2pris) return null;
  return { m: Math.round(m), pct: Math.round(((h.m2pris - m) / m) * 100), grupp: RUMNAMN[rumKlass(h.rooms)] || "lägenheter" };
}
// Liknande lediga: samma storlek eller ett rum hit eller dit, hyra inom 25 procent, helst nära. Bästa chans först.
export function liknande(h, list, n = 3) {
  const km = (a) => (a.lat && h.lat ? Math.hypot((a.lng - h.lng) * 62.3, (a.lat - h.lat) * 110.6) : 9);
  return list.filter((a) => a.id !== h.id && Math.abs((a.rooms || 0) - (h.rooms || 0)) <= 1 && Math.abs(a.rent - h.rent) <= h.rent * 0.25)
    .map((a) => ({ a, p: (ST[a.s] ? ST[a.s].rank : 3) * 2 + km(a) * 0.6 + (a.rooms === h.rooms ? 0 : 1.2) + Math.abs(a.rent - h.rent) / 2000 }))
    .sort((x, y) => x.p - y.p).slice(0, n).map((x) => x.a);
}
// En kalenderhändelse (.ics) för sista anmälningsdagen, med en påminnelse morgonen innan.
export function ics(h, url) {
  const d = h.sista.replace(/-/g, ""), nu = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const nasta = new Date(Date.parse(h.sista) + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
  const esc = (t) => String(t).replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lediq//Sista dag//SV", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${h.id}-sista@lediq.se`, `DTSTAMP:${nu}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${nasta}`,
    `SUMMARY:${esc("Sista dag att söka " + h.title + " (" + h.host + ")")}`,
    `DESCRIPTION:${esc(`${h.rooms} rum, ${h.m2} m², ${kr(h.rent)} i månaden. Anmäl intresse hos ${h.host}: ${h.url}\nAnnonsen hos Lediq: ${url}`)}`,
    `URL:${url}`, "BEGIN:VALARM", "TRIGGER:-PT15H", "ACTION:DISPLAY", `DESCRIPTION:${esc("I morgon är sista dagen att söka " + h.title)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";
}

export const ST = {
  ja: { label: "Du kvalar in", rank: 0 },
  forst: { label: "Utan kö", rank: 1 },
  ko: { label: "Kräver kötid", rank: 2 },
  nej: { label: "Utom räckhåll", rank: 3 },
};
export const canGet = (s) => s === "ja" || s === "forst";

// Inkomstkravet för en annons, i värdens egna termer.
export function krav(h) {
  const v = VARD[h.vard];
  return { v, need: Math.round(v.krav(h.rent)), netto: v.bas === "netto", cirka: !!v.cirka };
}

// Bedömningen. Den bygger på värdens publicerade krav och är en vägledning: värden avgör.
export function judge(h, inc, q) {
  const { v, need, netto: net, cirka } = krav(h);
  const have = net ? netto(inc) : inc;
  const base = { need, have, net, cirka };
  if (have < need) return { ...base, s: "nej", why: net ? `Kräver ${kr(need)} efter skatt` : `Kräver ${cirka ? "ca " : ""}${kr(need)} före skatt` };
  const pre = (h.student ? "Studentbostad. " : h.senior ? "Seniorboende. " : h.max25 ? "Max25, för dig som är 18–25 år. " : "") + (v.forbehall ? v.forbehall + ". " : "");
  if (h.kind === "snabb") return { ...base, s: "forst", why: pre + "Snabbspår, ingen kötid krävs" };
  if (h.vard === "helsingborgshem") {
    return q > 0 ? { ...base, s: "ja", why: pre + "Flest köpoäng får den" } : { ...base, s: "ko", why: pre + "Flest köpoäng får den, och du har inga" };
  }
  if (h.kind === "ko") return { ...base, s: "ja", why: pre + `Flest ${v.ko} hos ${v.namn} går först` };
  if (h.kind === "reg") return { ...base, s: "ja", why: pre + "Tidigast registrerad går oftast först" };
  return { ...base, s: "ja", why: pre + `Du klarar inkomstkravet, ${v.namn} väljer` };
}

export const SORTS = {
  chans: (a, b) => ST[a.s].rank - ST[b.s].rank || a.fresh - b.fresh || a.rent - b.rent,
  hyra: (a, b) => a.rent - b.rent,
  ny: (a, b) => a.fresh - b.fresh || a.rent - b.rent,
  sista: (a, b) => (a.sista || "9999").localeCompare(b.sista || "9999") || ST[a.s].rank - ST[b.s].rank || a.rent - b.rent,
  storst: (a, b) => (b.m2 || 0) - (a.m2 || 0) || a.rent - b.rent,
  m2pris: (a, b) => (a.m2pris || 1e9) - (b.m2pris || 1e9) || a.rent - b.rent,
};
export const rank = (list, inc, q, sort = "chans") => list.map((h) => ({ ...h, ...judge(h, inc, q) })).sort(SORTS[sort]);
// Det man kan kräva i filtret, och vilka av värdens egenskaper som räknas. Balkong räknar även inglasad och fransk balkong och uteplats.
export const MASTE = [
  ["balkong", "Balkong eller uteplats", /balkong|uteplats|terrass|altan/i],
  ["hiss", "Hiss", /^hiss$/i],
  ["disk", "Diskmaskin", /diskmaskin/i],
  ["tvatt", "Tvättmaskin", /tvättmaskin/i],
  ["varme", "Värme ingår", /värme ingår/i],
];
export const harAllt = (h, har) => !har || !har.length || har.every((k) => { const m = MASTE.find((x) => x[0] === k); return !m || h.feat.some((f) => m[2].test(f)); });
export const match = (h, f) =>
  (!f.area || [h.area, h.title, h.host, h.ort].some((t) => norm(t).includes(norm(f.area)))) &&
  (!f.rooms || (f.rooms === "4" ? h.rooms >= 4 : h.rooms === +f.rooms)) &&
  (!f.max || h.rent <= +f.max) &&
  (!f.minm2 || (h.m2 || 0) >= +f.minm2) &&
  (!f.vard || !f.vard.length || f.vard.includes(h.vard)) &&
  (!f.utanko || h.kind === "snabb") &&
  (!f.inflytt || (f.inflytt === "nu" ? h.move === "omgående" : !h.inflytt || h.inflytt <= f.inflyttSenast)) &&
  harAllt(h, f.har);

// Områden med flest lediga först.
export const omraden = (list) => {
  const n = new Map();
  for (const h of list) n.set(h.area, (n.get(h.area) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "sv")).map(([a]) => a);
};
// Områdets adress på sajten: /omraden/wilson-park/
export const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Alla områden vi har sett annonser i, också de som inte har något ledigt just nu, så att deras sidor finns kvar.
export const OMRADEN_KANDA = DATA.omraden || {};
export const perVard = (list) => VARDAR.map((v) => ({ v, n: list.filter((h) => h.vard === v.id).length }));
export { VARD, VARDAR };
