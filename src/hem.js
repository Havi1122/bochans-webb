// Annonserna och bedömningen av dem.
// Annonserna kommer från värdarnas egna sidor (scripts/hamta.mjs -> data/annonser.json): fakta och länk, inga bilder eller texter.
// Kraven är de som värdarna själva har publicerat (src/vardar.mjs).
import DATA from "../data/annonser.json";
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
    title: h.gata, area: h.omrade || h.ort, ort: h.ort, lat: h.lat, lng: h.lng,
    rooms: h.rum, m2: h.m2, rent: h.hyra, van: h.van, byggar: h.byggar,
    inflytt: h.inflytt, upplagd: h.upplagd || h.sedd, sista: h.sista,
    kind: URVAL_KIND[h.urval] || "urval", student: !!h.student, senior: !!h.senior, max25: !!h.max25,
    feat: h.finns || [],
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
});
export const aktuella = (dag) => HOMES.filter((h) => !h.sista || h.sista >= dag).map((h) => idag(h, dag));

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
};
export const rank = (list, inc, q, sort = "chans") => list.map((h) => ({ ...h, ...judge(h, inc, q) })).sort(SORTS[sort]);
export const match = (h, f) =>
  (!f.area || [h.area, h.title, h.host, h.ort].some((t) => norm(t).includes(norm(f.area)))) &&
  (!f.rooms || (f.rooms === "4" ? h.rooms >= 4 : h.rooms === +f.rooms)) &&
  (!f.max || h.rent <= +f.max);

// Områden med flest lediga först.
export const omraden = (list) => {
  const n = new Map();
  for (const h of list) n.set(h.area, (n.get(h.area) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "sv")).map(([a]) => a);
};
export const perVard = (list) => VARDAR.map((v) => ({ v, n: list.filter((h) => h.vard === v.id).length }));
export { VARD, VARDAR };
