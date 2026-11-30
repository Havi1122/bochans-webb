import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, MotionConfig, LayoutGroup, useInView, useReducedMotion } from "framer-motion";
import { Wordmark, AppIcon } from "./brand.jsx";
import { createCity, loadImage, FOCUS } from "./stad.js";

const kr = (n) => n.toLocaleString("sv-SE") + " kr";
const EASE = [0.22, 1, 0.36, 1];
const MotionOn = createContext(false);
const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

// Exempelannonser. Påhittade, med rimliga hyror för Helsingborg.
const HOMES = [
  { id: "soder", title: "Ljus tvåa med balkong", alt: "Ljust vardagsrum med grå soffa och balkongdörr", area: "Söder", rooms: 2, m2: 58, rent: 7450, mult: 3, kind: "urval", move: "1 feb", host: "Privat hyresvärd", fresh: 0 },
  { id: "tagaborg", title: "Sekelskiftesetta med kamin", alt: "Sekelskiftesrum med stuckatur, kamin och breda golvplankor", area: "Tågaborg", rooms: 1, m2: 38, rent: 5900, mult: 3, kind: "forst", move: "1 jan", host: "Liten hyresvärd", fresh: 1 },
  { id: "dalhem", title: "Trea med egen uteplats", alt: "Kök med köksö och glasdörr ut mot uteplatsen", area: "Dalhem", rooms: 3, m2: 69, rent: 7950, mult: 3, kind: "urval", move: "1 mars", host: "Fastighetsbolag", fresh: 0 },
  { id: "planteringen", title: "Tvåa med inglasad balkong", alt: "Kök med matbord framför balkongdörren", area: "Planteringen", rooms: 2, m2: 61, rent: 6950, mult: 2.5, kind: "ko", years: 1, move: "1 feb", host: "Kommunalt bostadsbolag", fresh: 3 },
  { id: "ramlosa", title: "Tvåa i lugnt område", alt: "Vardagsrum i beige med utsikt mot träd", area: "Ramlösa", rooms: 2, m2: 57, rent: 7100, mult: 3, kind: "forst", move: "15 jan", host: "Privat hyresvärd", fresh: 0 },
  { id: "norr", title: "Etta nära Norra hamnen", alt: "Nybyggd etta med pentry och sovdel bakom spaljé", area: "Norr", rooms: 1, m2: 36, rent: 5650, mult: 3, kind: "ko", years: 1, move: "1 feb", host: "Kommunalt bostadsbolag", fresh: 1 },
  { id: "centrum", title: "Etta mitt i stan", alt: "Soffhörna vid fönster mot innergården", area: "Centrum", rooms: 1, m2: 34, rent: 6400, mult: 3, kind: "ko", years: 5, move: "1 april", host: "Fastighetsbolag", fresh: 5 },
  { id: "eneborg", title: "Etta med alkov", alt: "Sovalkov med säng under fönstret och hängväxter", area: "Eneborg", rooms: 1, m2: 33, rent: 5200, mult: 3, kind: "forst", move: "1 jan", host: "Fastighetsbolag", fresh: 2 },
  { id: "fredriksdal", title: "Trea med två balkonger", alt: "Stort vardagsrum med hörnsoffa och balkongdörr", area: "Fredriksdal", rooms: 3, m2: 74, rent: 9800, mult: 3, kind: "ko", years: 3, move: "1 mars", host: "Kommunalt bostadsbolag", fresh: 4 },
  { id: "olympia", title: "Tvåa nära Olympia", alt: "Vardagsrum med grå soffa och stora fönster", area: "Olympia", rooms: 2, m2: 55, rent: 8200, mult: 3, kind: "forst", move: "15 jan", host: "Fastighetsbolag", fresh: 6 },
  { id: "raa", title: "Tvåa nära havet", alt: "Luftigt vardagsrum med stort fönster och ljus soffa", area: "Råå", rooms: 2, m2: 63, rent: 8600, mult: 3, kind: "urval", move: "1 april", host: "Liten hyresvärd", fresh: 3 },
  { id: "stattena", title: "Fyra för familjen", alt: "Stort kök med matbord för hela familjen", area: "Stattena", rooms: 4, m2: 92, rent: 11900, mult: 3, kind: "ko", years: 3, move: "1 maj", host: "Kommunalt bostadsbolag", fresh: 7 },
];
// Detaljer som visas när man klickar på en annons.
const DETAILS = {
  soder: { floor: "3 av 4", feat: ["Balkong", "Diskmaskin", "Tvättstuga i huset", "Cykelrum"],
    desc: "Ljus tvåa i ett 50-talshus med balkong mot gården. Vardagsrummet har fönster åt två håll, köket rymmer ett bord för fyra och sovrummet tar en dubbelsäng. Några minuters promenad till Knutpunkten.",
    more: [["soder-2", "Kök med matplats vid fönstret"], ["soder-3", "Sovrum med dubbelsäng och ljusa väggar"]] },
  tagaborg: { floor: "2 av 3", feat: ["Högt i tak", "Stuckatur", "Kamin", "Förråd i källaren"],
    desc: "Etta i ett hus från tidigt 1900-tal, med högt i tak, stuckatur och en gammal kamin som fått stå kvar. Breda golvplankor och stora fönster. Kaminen är till för att titta på, den får inte eldas i.",
    more: [["tagaborg-2", "Kök med rosa kakel och fönster mot gården"]] },
  dalhem: { floor: "Bottenvåning", feat: ["Egen uteplats", "Diskmaskin", "Tvättmaskin", "Förråd"],
    desc: "Trea på bottenvåningen med glasdörr ut till en egen uteplats. Kök och vardagsrum i ett, två sovrum åt det tysta hållet och egen tvättmaskin i badrummet.",
    more: [["dalhem-2", "Vardagsrum i öppen planlösning mot köket"], ["dalhem-3", "Sovrum med fönster mot grönska"]] },
  planteringen: { floor: "4 av 6", feat: ["Inglasad balkong", "Hiss", "Tvättstuga", "Buss utanför"],
    desc: "Tvåa på fjärde våningen med inglasad balkong i söderläge. Matplatsen ligger vid balkongdörren och sovrummet mot gården. Hiss och tvättstuga i huset.",
    more: [["planteringen-2", "Vardagsrum med soffa och stora fönster"], ["planteringen-3", "Sovrum med platsbyggda garderober"]] },
  ramlosa: { floor: "1 av 3", feat: ["Nyrenoverat badrum", "Egen tvättmaskin", "Förråd", "Parkering"],
    desc: "Rymlig tvåa i ett mindre hus med sex lägenheter. Vardagsrummet vetter mot trädgården, badrummet är nyrenoverat och tvättmaskinen finns i lägenheten. Ramlösa brunnspark ligger en kort promenad bort.",
    more: [["ramlosa-2", "Matplats med pendellampa vid fönstret"], ["ramlosa-3", "Sovrum med säng och långa gardiner"]] },
  norr: { floor: "5 av 7", feat: ["Hiss", "Pentry", "Byggt 2019", "Nära havet"],
    desc: "Smart planerad etta i ett nyare hus nära Norra hamnen. Sovdelen skiljs av med en spaljé och pentryt har induktionshäll. Några minuter ner till havet.",
    more: [["norr-2", "Pentry och matplats vid entrén"]] },
  centrum: { floor: "3 av 5", feat: ["Hiss", "Innergård", "Fiber"],
    desc: "Etta mot en lugn innergård mitt i stan. Rummet rymmer både soffa och säng, och köket har nya vitvaror. Stortorget och Knutpunkten ligger några minuter bort.",
    more: [["centrum-2", "Kök med vita luckor och gott om arbetsyta"]] },
  eneborg: { floor: "2 av 4", feat: ["Sovalkov", "Tvättstuga", "Cykelrum"],
    desc: "Etta med sovalkov, så att vardagsrummet får vara ett vardagsrum. Köket har plats för ett mindre bord, och tvättstuga och cykelrum finns i huset.",
    more: [["eneborg-2", "Kök med utsikt in mot vardagsrummet"]] },
  fredriksdal: { floor: "6 av 8", feat: ["Två balkonger", "Hiss", "Badkar", "Diskmaskin"],
    desc: "Genomgående trea med en balkong åt varje håll: morgonsol i köket och kvällssol i vardagsrummet. Två sovrum och badrum med badkar. Nära Fredriksdals friluftsmuseum.",
    more: [["fredriksdal-2", "Kök med matbord vid fönstret"], ["fredriksdal-3", "Ljust sovrum med växter"]] },
  olympia: { floor: "2 av 4", feat: ["Nyrenoverat kök", "Diskmaskin", "Tvättstuga"],
    desc: "Tvåa med stora fönster och ljust vardagsrum, ett kvarter från Olympia. Köket är nyrenoverat och sovrummet rymmer både dubbelsäng och garderober.",
    more: [["olympia-2", "Soffhörna vid fönstret"], ["olympia-3", "Sovrum med parkettgolv"]] },
  raa: { floor: "1 av 2", feat: ["Högt i tak", "Originalgolv", "Förråd", "Nära stranden"],
    desc: "Tvåa i ett äldre hus i Råå, några minuter från hamnen och stranden. Högt i tak, spröjsade fönster och originalgolv. Värden bor själv i huset.",
    more: [["raa-2", "Kök med matbord och öppna hyllor"], ["raa-3", "Sovrum med byrå och högt i tak"]] },
  stattena: { floor: "3 av 4", feat: ["Balkong", "Diskmaskin", "Tvättstuga", "Lekplats på gården"],
    desc: "Rymlig fyra med stort kök där hela familjen får plats runt bordet. Tre sovrum, balkong och skola och förskola i närheten.",
    more: [["stattena-2", "Vardagsrum med hörnsoffa"], ["stattena-3", "Sovrum med säng mot spjälvägg"], ["stattena-4", "Sovrum med plats för skrivbord"]] },
};
HOMES.forEach((h) => Object.assign(h, DETAILS[h.id]));
const AREAS = ["Söder", "Centrum", "Tågaborg", "Planteringen", "Ramlösa", "Dalhem", "Norr", "Råå", "Olympia", "Fredriksdal", "Eneborg", "Stattena"];

const ST = {
  ja: { label: "Du kvalar in", rank: 0 },
  forst: { label: "Först till kvarn", rank: 1 },
  ko: { label: "Kräver kötid", rank: 2 },
  nej: { label: "Utom räckhåll", rank: 3 },
};
const canGet = (s) => s === "ja" || s === "forst";
const qText = (q) => (q === 0 ? "ingen" : q === 5 ? "5+ års" : q + " års");

function judge(h, inc, q) {
  const need = Math.round(h.rent * h.mult);
  if (inc < need) return { s: "nej", why: `Kräver ${kr(need)} i inkomst` };
  if (h.kind === "ko" && q < h.years) return { s: "ko", why: `Kräver ${h.years} års kötid` };
  if (h.kind === "forst") return { s: "forst", why: "Först till kvarn bland godkända" };
  return { s: "ja", why: h.kind === "ko" ? "Du har kötiden som krävs" : "Du uppfyller kraven" };
}
const SORTS = {
  chans: (a, b) => ST[a.s].rank - ST[b.s].rank || a.rent - b.rent,
  hyra: (a, b) => a.rent - b.rent,
  ny: (a, b) => a.fresh - b.fresh || a.rent - b.rent,
};
const rank = (inc, q, sort = "chans") => HOMES.map((h) => ({ ...h, ...judge(h, inc, q) })).sort(SORTS[sort]);
const match = (h, f) =>
  (!f.area || norm(h.area).includes(norm(f.area)) || norm(h.title).includes(norm(f.area))) &&
  (!f.rooms || (f.rooms === "4" ? h.rooms >= 4 : h.rooms === +f.rooms)) &&
  (!f.max || h.rent <= +f.max);

/* ---------- ikoner ---------- */
const I = ({ size = 18, sw = 2, children, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);
const Check = (p) => <I {...p}><path d="M20 6 9 17l-5-5" /></I>;
const Bolt = (p) => <I {...p}><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" /></I>;
const Clock = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></I>;
const Bell = (p) => <I {...p}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></I>;
const ArrowUR = (p) => <I className="i-ur" {...p}><path d="M7 7h10v10" /><path d="M7 17 17 7" /></I>;
const Arrow = (p) => <I className="i-r" {...p}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></I>;
const Alert = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 8v5" /><path d="M12 16h.01" /></I>;
const Pin = (p) => <I {...p}><path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></I>;
const Search = (p) => <I {...p}><circle cx="11" cy="11" r="7.5" /><path d="m21 21-4.3-4.3" /></I>;
const User = (p) => <I {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" /></I>;
const Heart = ({ on, ...p }) => <I fill={on ? "currentColor" : "none"} {...p}><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z" /></I>;
const Layers = (p) => <I {...p}><path d="m12 3 9 4.5-9 4.5-9-4.5z" /><path d="m3 12 9 4.5 9-4.5" /><path d="m3 16.5 9 4.5 9-4.5" /></I>;
const Filter = (p) => <I {...p}><path d="M4 6h16" /><path d="M7 12h10" /><path d="M10 18h4" /></I>;
const Plug = (p) => <I {...p}><path d="M9 2v6" /><path d="M15 2v6" /><path d="M6 8h12v3a6 6 0 0 1-12 0z" /><path d="M12 17v5" /></I>;
const Gift = (p) => <I {...p}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v9H5v-9" /><path d="M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5M12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5" /></I>;
const Pause = (p) => <I {...p}><path d="M9 5v14M15 5v14" /></I>;
const Play = (p) => <I {...p}><path d="M7 4.5v15l12-7.5z" /></I>;

const XIcon = (p) => <I {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></I>;
const ChevL = (p) => <I {...p}><path d="m15 18-6-6 6-6" /></I>;
const ChevR = (p) => <I {...p}><path d="m9 18 6-6-6-6" /></I>;
const ShareIc = (p) => <I {...p}><path d="M12 3v12" /><path d="m7 8 5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></I>;

const ICON = { ja: Check, forst: Bolt, ko: Clock, nej: null };

function Chip({ s, n }) {
  const Ic = ICON[s];
  return (
    <span className={"chip st-" + s}>
      {Ic && <Ic size={15} sw={2.4} />}
      {ST[s].label}
      {n != null && <b>{n}</b>}
    </span>
  );
}

/* ---------- annonsfoton (exempelbilder från Unsplash) ---------- */
const IMG_W = [320, 640, 1024];
function Photo({ h, k = h && h.id, alt = h && h.alt, sizes = "(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 400px", eager = false }) {
  return (
    <img className="photo" src={`img/${k}-640.webp`} srcSet={IMG_W.map((w) => `img/${k}-${w}.webp ${w}w`).join(", ")}
      sizes={sizes} width="640" height="427" alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" />
  );
}

/* ---------- små rörelsehjälpare ---------- */
function Num({ v }) {
  return (
    <span className="num">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={v} initial={{ y: "0.5em", opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-0.5em", opacity: 0 }} transition={{ duration: 0.25 }}>{v}</motion.span>
      </AnimatePresence>
    </span>
  );
}

function Reveal({ as = "div", delay = 0, y = 24, children, ...p }) {
  const M = motion[as];
  return (
    <M initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7, ease: EASE, delay }} {...p}>{children}</M>
  );
}

const Words = ({ text, from = 0 }) => text.split(" ").map((w, i) => (
  <React.Fragment key={i}>{i > 0 ? " " : null}<span className="w" style={{ "--i": from + i }}>{w}</span></React.Fragment>
));

/* ---------- staden: en tuschteckning där lediga lägenheter får riktig färg ---------- */
// Nålarna, i den ordning de visas. Lägena är andelar av stadsbilden (public/img/stad-*):
// d = dator, m = mobil. Saknas m visas nålen inte i mobilen, där bara en del av staden får plats.
const PINS = [
  { id: "centrum", d: [0.712, 0.505], m: [0.632, 0.5] },
  { id: "norr", d: [0.845, 0.6], m: [0.58, 0.78] },
  { id: "soder", d: [0.5, 0.775], m: [0.445, 0.44] },
  { id: "tagaborg", d: [0.855, 0.45] },
  { id: "eneborg", m: [0.26, 0.9] },
];
const NARROW = "(max-width: 760px)";
// Hur stor färgfläcken är, i andelar av stadsbildens höjd: på nålen som visas, på övriga nålar (0 = ingen) och under muspekaren.
const LENS = { on: 0.17, idle: 0, mouse: 0.115 };
const MOUSE = PINS.length; // linsen som följer muspekaren

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const read = () => setNarrow(mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, []);
  return narrow;
}

const FEED_MS = 3400; // så länge varje exempel visas
// Bläddrar mellan nålarna så länge hjälten syns och ingen håller på med något i den.
function useFeed(active, count) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!active || count < 2) return undefined;
    const t = setTimeout(() => setK((x) => (x + 1) % count), FEED_MS);
    return () => clearTimeout(t);
  }, [active, k, count]);
  return [k % Math.max(1, count), setK];
}

const digits = (s) => s.replace(/\D/g, "").replace(/^0+/, "").slice(0, 6);
const spaced = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Sökrutan frågar det ingen annan frågar: vad du tjänar och hur länge du har stått i kö.
function SearchBar({ filters, prof, onSearch }) {
  const [area, setArea] = useState(filters.area);
  const [inc, setInc] = useState("");
  const [q, setQ] = useState(prof.q);
  useEffect(() => { setArea(filters.area); }, [filters.area]);
  useEffect(() => { setQ(prof.q); if (prof.own) setInc(String(prof.inc)); }, [prof.q, prof.inc, prof.own]);
  return (
    <form className="search fade" role="search" aria-label="Se vilka lägenheter du kan få"
      onSubmit={(e) => { e.preventDefault(); onSearch({ area: area.trim() }, { inc: inc ? +inc : null, q }); }}>
      <label className="s-field s-area">
        <span className="s-lbl">Område</span>
        <span className="s-in"><Pin size={18} /><input type="text" value={area} placeholder="Hela Helsingborg" autoComplete="off"
          onChange={(e) => setArea(e.target.value)} /></span>
      </label>
      <label className="s-field">
        <span className="s-lbl">Inkomst före skatt</span>
        <span className="s-in"><input type="text" inputMode="numeric" value={spaced(inc)} placeholder="t.ex. 28 000" autoComplete="off"
          onChange={(e) => setInc(digits(e.target.value))} /><span className="s-unit">kr/mån</span></span>
      </label>
      <label className="s-field">
        <span className="s-lbl">Kötid</span>
        <select value={q} onChange={(e) => setQ(+e.target.value)}>
          {QS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <motion.button whileTap={{ scale: 0.97 }} className="btn btn-ink s-btn" type="submit">Visa vad jag kan få</motion.button>
    </form>
  );
}

function City({ shown, narrow, onHover, onOpen, onLive }) {
  const on = useContext(MotionOn);
  const media = useRef(null);
  const scene = useRef(null);
  const cv = useRef(null);
  const ink = useRef(null);
  const city = useRef(null);
  const els = useRef({});
  const placed = useRef([]);
  const moving = useRef(on);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const all = useMemo(() => rank(24000, 1), []);
  const pins = useMemo(() => PINS.filter((p) => (narrow ? p.m : p.d)).map((p) => ({ id: p.id, at: narrow ? p.m : p.d })), [narrow]);
  moving.current = on;
  useEffect(() => { setReady(true); }, []);

  // Nålarna följer med husen de står på när kameran rör sig.
  const place = useCallback((px, py, box) => {
    for (const p of placed.current) {
      const el = els.current[p.id];
      if (el) el.style.transform = `translate3d(${(p.k * px * box.w).toFixed(2)}px,${(p.k * py * box.h).toFixed(2)}px,0)`;
    }
  }, []);

  // Starta när teckningen är laddad och webbläsaren har en lugn stund. Går något fel ligger teckningen kvar som den är.
  useEffect(() => {
    const img = ink.current;
    if (!img || (navigator.connection && navigator.connection.saveData)) return undefined;
    let dead = false;
    let made = null;
    const boot = async () => {
      try {
        if (!img.complete || !img.naturalWidth) {
          await new Promise((res, rej) => { img.addEventListener("load", res, { once: true }); img.addEventListener("error", rej, { once: true }); });
        }
        const need = scene.current.getBoundingClientRect().width * Math.min(window.devicePixelRatio || 1, 2);
        const [photo, depth] = await Promise.all([loadImage(`img/stad-foto-${need > 1900 ? 2000 : need > 1250 ? 1600 : 1000}.webp`), loadImage("img/stad-djup.webp")]);
        if (dead) return;
        made = createCity({ canvas: cv.current, media: media.current, scene: scene.current, ink: img, photo, depth, onFrame: place });
        if (!made) return;
        city.current = made;
        setLive(true);
        onLive(true);
      } catch (e) { /* stillbilden duger */ }
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(boot, { timeout: 1500 }) : setTimeout(boot, 250);
    return () => {
      dead = true;
      if (window.cancelIdleCallback && window.requestIdleCallback) window.cancelIdleCallback(idle); else clearTimeout(idle);
      if (made) made.destroy();
      city.current = null;
    };
  }, [place, onLive]);

  // Färgen ligger på den nål som visas just nu.
  useEffect(() => {
    const c = city.current;
    if (!c) return;
    placed.current = pins.map((p) => ({ id: p.id, k: -(c.depthAt(p.at[0], p.at[1]) - FOCUS) }));
    const big = LENS.on * (narrow ? 1.25 : 1);
    for (let i = 0; i < PINS.length; i++) {
      const p = pins[i];
      if (p) c.lens(i, p.at[0], p.at[1], p.id === shown ? big : LENS.idle, 1);
      else c.lens(i, 0.5, 0.5, 0, 0);
    }
    if (!on) c.snap();
  }, [live, pins, shown, narrow, on]);

  useEffect(() => { if (city.current) city.current.orbit(on); }, [live, on]);

  // Muspekaren färglägger staden där den är, och kameran lutar sig lite efter den och efter skrollningen.
  useEffect(() => {
    const c = city.current;
    const card = media.current && media.current.parentElement;
    if (!c || !card) return undefined;
    const move = (e) => {
      if (e.pointerType !== "mouse") return;
      const s = scene.current.getBoundingClientRect();
      const m = media.current.getBoundingClientRect();
      c.lens(MOUSE, (e.clientX - s.left) / s.width, (e.clientY - s.top) / s.height, LENS.mouse, 1, true);
      if (moving.current) c.tilt(-((e.clientX - m.left) / m.width - 0.5) * 0.02, -((e.clientY - m.top) / m.height - 0.5) * 0.014);
    };
    const leave = () => { c.fade(MOUSE); c.tilt(0, 0); };
    const scroll = () => {
      if (!moving.current) return;
      const m = media.current.getBoundingClientRect();
      c.scroll(Math.max(0, Math.min(1, -m.top / Math.max(1, m.height))) * 0.035);
    };
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", scroll);
    };
  }, [live]);

  return (
    <div className="hero-media" ref={media}>
      <div className="scene" ref={scene} aria-hidden="true">
        <img ref={ink} className="scene-ink" src="img/stad-linje-1600.webp"
          srcSet="img/stad-linje-1000.webp 1000w, img/stad-linje-1600.webp 1600w, img/stad-linje-2000.webp 2000w"
          sizes="(max-width: 760px) 75vw, (max-width: 1378px) 108vw, 1488px" width="2000" height="1000" alt=""
          fetchpriority="high" decoding="async" draggable="false" />
      </div>
      <canvas ref={cv} className={"city-cv" + (live ? " live" : "")} aria-hidden="true" />
      <div className="hero-shade" aria-hidden="true" />
      {ready && (
        <ul className="scene pins" aria-label="Exempel på lediga lägenheter, utsatta i staden">
          {pins.map((p, n) => {
            const h = all.find((x) => x.id === p.id);
            const Ico = ICON[h.s];
            return (
              <li key={p.id} className={"pin" + (shown === p.id ? " on" : "")} ref={(el) => { els.current[p.id] = el; }}
                style={{ "--u": p.at[0], "--v": p.at[1] }}>
                <motion.a className="pin-a" href={"#annons-" + p.id} initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 + n * 0.12, type: "spring", stiffness: 420, damping: 26 }}
                  onClick={(e) => { e.preventDefault(); onOpen(p.id); }}
                  onPointerEnter={(e) => { if (e.pointerType === "mouse") onHover(p.id); }} onPointerLeave={() => onHover(null)}
                  onFocus={() => onHover(p.id)} onBlur={() => onHover(null)}>
                  <span className="pin-l">
                    {Ico && <Ico size={13} sw={2.6} />}
                    <span className="sr">{h.area}, {h.rooms} rum, </span>{kr(h.rent)}<span className="sr">, {ST[h.s].label}</span>
                  </span>
                  <span className="pin-d" />
                </motion.a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FloatCard({ id, onOpen, onHold }) {
  const all = useMemo(() => rank(24000, 1), []);
  const first = useRef(true);
  const h = all.find((x) => x.id === id);
  const delay = first.current ? 1.1 : 0.05;
  useEffect(() => { first.current = false; }, []);
  return (
    <AnimatePresence mode="wait">
      <motion.div key={h.id} className="float" onPointerEnter={() => onHold(true)} onPointerLeave={() => onHold(false)}
        initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
        transition={{ delay, type: "spring", stiffness: 260, damping: 24 }}>
        <div className="ph float-ph"><Photo h={h} sizes="96px" eager />{h.fresh === 0 && <span className="lc-new">Ny i dag</span>}</div>
        <div className="float-body">
          <Chip s={h.s} />
          <b className="float-t"><a className="lc-link" href={"#annons-" + h.id} onClick={(e) => { e.preventDefault(); onOpen(h.id); }}>{h.title}</a></b>
          <span className="float-m">{h.area} · {h.rooms} rum · {h.m2} m²</span>
          <span className="float-p"><b>{kr(h.rent)}</b> /mån</span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function Hero({ filters, prof, onSearch, still, setStill, onOpen }) {
  const on = useContext(MotionOn);
  const cardRef = useRef(null);
  const seen = useInView(cardRef, { amount: 0.3 });
  const narrow = useNarrow();
  const feed = useMemo(() => PINS.filter((p) => (narrow ? p.m : p.d)).map((p) => p.id), [narrow]);
  const [hover, setHover] = useState(null);   // nålen man pekar på eller har fokus på
  const [hold, setHold] = useState(false);    // pekar på kortet
  const [busy, setBusy] = useState(false);    // är i sökfältet
  const [colour, setColour] = useState(false); // staden ritas med färg (kräver WebGL)
  const [k, setK] = useFeed(on && seen && !hover && !hold && !busy, feed.length);
  // Nålen man pekar på blir den som visas, och flödet fortsätter därifrån när man släpper den.
  const onHover = useCallback((id) => {
    setHover(id);
    const i = id ? feed.indexOf(id) : -1;
    if (i >= 0) setK(i);
  }, [feed, setK]);
  const shown = feed[k];
  return (
    <section className="hero" id="top" aria-labelledby="h1">
      <div className="hero-card" ref={cardRef}>
        <div className="hero-copy" onFocus={() => setBusy(true)} onBlur={() => setBusy(false)}>
          <h1 id="h1"><Words text="Vilka hyresrätter kan du få i Helsingborg?" /></h1>
          <p className="hero-sub fade">Alla värdar på ett ställe, även de små. Fyll i inkomst och kötid, så ser du vilka lägenheter du kvalar in på.</p>
          <SearchBar filters={filters} prof={prof} onSearch={onSearch} />
          <p className="hero-free fade">Gratis och utan abonnemang. Ansökan gör du direkt hos värden.</p>
        </div>
        <FloatCard id={shown} onOpen={onOpen} onHold={setHold} />
        <City shown={shown} narrow={narrow} onHover={onHover} onOpen={onOpen} onLive={setColour} />
        <div className="hero-foot">
          <button type="button" className="still-btn" onClick={() => setStill(!still)}>
            {still ? <Play size={18} /> : <Pause size={18} />}
            <span className="sr">{still ? "Starta rörelserna" : "Pausa rörelserna"}</span>
          </button>
          <p className="hero-note">{colour ? "Färgen visar var det finns ledigt. " : ""}Annonserna här är exempel.</p>
        </div>
      </div>
    </section>
  );
}

/* ---------- annonserna ---------- */
const PRESETS = [
  { l: "Nytt jobb", inc: 25000, q: 0 },
  { l: "Länge i kö", inc: 24000, q: 5 },
  { l: "Två som flyttar ihop", inc: 48000, q: 1 },
];
const QS = [[0, "Ingen"], [1, "1 år"], [3, "3 år"], [5, "5 år+"]];
const PROFILE_KEY = "bochans-profil";
const MIN = 8000, MAX = 70000;

function ListingCard({ h, saved, onSave, onOpen }) {
  return (
    <article className={"lcard is-" + h.s} aria-labelledby={"t-" + h.id}>
      <div className="lc-img">
        <Photo h={h} />
        <div className="lc-badges">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={h.s} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.15 }}><Chip s={h.s} /></motion.span>
          </AnimatePresence>
          {h.fresh <= 1 && <span className="lc-new">Ny</span>}
        </div>
        <motion.button type="button" whileTap={{ scale: 0.85 }} className={"heart" + (saved ? " on" : "")} aria-pressed={saved}
          aria-label={(saved ? "Ta bort " : "Spara ") + h.title} onClick={onSave}>
          <Heart on={saved} size={18} />
        </motion.button>
      </div>
      <div className="lc-body">
        <h3 id={"t-" + h.id}>
          <a className="lc-link" href={"#annons-" + h.id} onClick={(e) => { e.preventDefault(); onOpen(h.id); }}>{h.title}</a>
        </h3>
        <p className="lc-meta">{h.area} · {h.rooms} rum · {h.m2} m²</p>
        <p className="lc-price"><b>{kr(h.rent)}</b> /mån · Inflytt {h.move}</p>
        <p className="lc-why">{h.why}</p>
        <p className="lc-host">{h.host}</p>
      </div>
    </article>
  );
}

function Listings({ filters, setFilters, prof, setProf, saved, toggleSave, open, setOpen, onOpen }) {
  const [sort, setSort] = useState("chans");
  const [only, setOnly] = useState(false);
  const [all, setAll] = useState(false);
  const list = useMemo(() => rank(prof.inc, prof.q, sort), [prof, sort]);
  const shown = list.filter((h) => match(h, filters) && (!only || canGet(h.s)));
  const can = shown.filter((h) => canGet(h.s)).length;
  const visible = all ? shown : shown.slice(0, 6);
  const pct = Math.min(100, Math.max(0, ((prof.inc - MIN) / (MAX - MIN)) * 100));
  const active = filters.area || filters.rooms || filters.max || only;
  return (
    <section className="band" id="lediga" aria-labelledby="h-lediga">
      <div className="wrap">
        <div className="l-head">
          <h2 id="h-lediga">Det här kan du få i dag</h2>
          <p className="l-count" aria-live="polite"><b>{shown.length}</b> lediga{filters.area ? ` som matchar ”${filters.area}”` : " i Helsingborg"}, <b>{can}</b> kan du söka</p>
        </div>
        <div className="chips-row" role="group" aria-label="Välj område">
          <button type="button" aria-pressed={!filters.area} onClick={() => setFilters({ ...filters, area: "" })}>Alla områden</button>
          {AREAS.map((a) => (
            <button type="button" key={a} aria-pressed={norm(filters.area) === norm(a)} onClick={() => setFilters({ ...filters, area: a })}>{a}</button>
          ))}
        </div>
        <div className="tools">
          <button type="button" className="prof-btn" aria-expanded={open} aria-controls="profil" onClick={() => setOpen(!open)}>
            <span className="prof-ic"><User size={18} /></span>
            <span>Din chans räknas på <b>{kr(prof.inc)}</b> i månaden och <b>{qText(prof.q)}</b> kötid</span>
            <span className="prof-edit">{open ? "Klar" : "Ändra"}</span>
          </button>
          <label className="switch">
            <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
            <span className="sw-track" aria-hidden="true"><span /></span>Bara där jag kvalar in
          </label>
          <div className="picks">
            <label className="sort">
              <span className="sr">Antal rum</span>
              <select value={filters.rooms} onChange={(e) => setFilters({ ...filters, rooms: e.target.value })}>
                <option value="">Alla storlekar</option>
                <option value="1">1 rum</option>
                <option value="2">2 rum</option>
                <option value="3">3 rum</option>
                <option value="4">4 rum eller fler</option>
              </select>
            </label>
            <label className="sort">
              <span className="sr">Högsta hyra</span>
              <select value={filters.max} onChange={(e) => setFilters({ ...filters, max: e.target.value })}>
                <option value="">Alla hyror</option>
                {[6000, 7000, 8000, 9000, 10000, 12000].map((v) => <option key={v} value={v}>Högst {kr(v)}</option>)}
              </select>
            </label>
            <label className="sort">
              <span className="sr">Sortera</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="chans">Bäst chans först</option>
                <option value="hyra">Lägst hyra</option>
                <option value="ny">Nyast</option>
              </select>
            </label>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div id="profil" className="prof-panel" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
              <div className="prof-in">
                <fieldset>
                  <legend>Testa som</legend>
                  <div className="presets">
                    {PRESETS.map((p) => (
                      <button key={p.l} type="button" aria-pressed={prof.inc === p.inc && prof.q === p.q}
                        onClick={() => setProf({ ...prof, inc: p.inc, q: p.q })}>{p.l}</button>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <div className="ctrl-head">
                    <label htmlFor="inkomst">Inkomst per månad före skatt</label>
                    <output htmlFor="inkomst">{kr(prof.inc)}</output>
                  </div>
                  <input id="inkomst" className="range" type="range" min={MIN} max={MAX} step={500} value={prof.inc}
                    onChange={(e) => setProf({ ...prof, inc: +e.target.value, own: true })} style={{ "--p": pct + "%" }} />
                  <div className="range-ends"><span>{kr(MIN)}</span><span>{kr(MAX)}</span></div>
                </div>
                <fieldset>
                  <legend>Din kötid</legend>
                  <div className="seg">
                    {QS.map(([v, l]) => (
                      <label key={v} className={"seg-opt" + (prof.q === v ? " on" : "")}>
                        <input type="radio" name="kotid" value={v} checked={prof.q === v} onChange={() => setProf({ ...prof, q: v })} />{l}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <LayoutGroup>
          <ul className="grid">
            <AnimatePresence mode="popLayout" initial={false}>
              {visible.map((h) => (
                <motion.li key={h.id} layout="position" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }} transition={{ type: "spring", stiffness: 380, damping: 34 }}>
                  <ListingCard h={h} saved={saved.has(h.id)} onSave={() => toggleSave(h.id)} onOpen={onOpen} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </LayoutGroup>
        {shown.length === 0 && (
          <div className="empty-state">
            <b>Inga lediga lägenheter matchar just nu.</b>
            <p>Ändra filtren, eller skapa en bevakning så säger vi till när något dyker upp.</p>
            <button type="button" className="btn btn-line btn-s" onClick={() => { setFilters({ area: "", rooms: "", max: "" }); setOnly(false); }}>Rensa filtren</button>
          </div>
        )}
        <div className="more">
          {shown.length > 6 && (
            <button type="button" className="btn btn-line" onClick={() => setAll(!all)}>{all ? "Visa färre" : `Visa alla ${shown.length} lägenheter`}</button>
          )}
          {active && shown.length > 0 && (
            <button type="button" className="linkbtn" onClick={() => { setFilters({ area: "", rooms: "", max: "" }); setOnly(false); }}>Rensa filtren</button>
          )}
        </div>
        <p className="small sample">Exempel. Lägenheterna och kraven är påhittade för att visa idén, och fotona är lånade från Unsplash.</p>
      </div>
    </section>
  );
}

/* ---------- en annons i detalj ---------- */
const multText = (m) => m.toLocaleString("sv-SE");
const qShort = (q) => (q === 0 ? "Ingen" : q === 5 ? "5 år+" : q + " år");
const ago = (d) => (d === 0 ? "i dag" : d === 1 ? "i går" : d + " dagar sedan");
const URVAL = { urval: "Värden väljer", forst: "Först till kvarn", ko: "Längst kötid först" };
const VERDICT = {
  ja: (h) => ({ t: "Du kvalar in", p: h.kind === "ko" ? "Du har kötiden som krävs. Den som stått längst i kön får erbjudandet först." : "Du uppfyller värdens krav. Värden väljer bland alla som gör det, så skicka intresse i god tid." }),
  forst: () => ({ t: "Du kvalar in, först till kvarn", p: "Du uppfyller kraven, och värden tar den som hör av sig först. Här lönar det sig att vara snabb." }),
  ko: (h, p) => ({ t: "Du saknar kötid", p: `Värden kräver ${h.years} års kötid och du har ${p.q === 0 ? "ingen" : qShort(p.q).toLowerCase()}. Ställ dig i kön redan nu, så börjar tiden räknas.` }),
  nej: (h, p, need) => ({ t: "Inkomsten räcker inte", p: `Värden kräver ${kr(need)} i månaden och du har ${kr(p.inc)}.` }),
};

function ChanceBox({ h, prof, onEdit }) {
  const need = Math.round(h.rent * h.mult);
  const v = VERDICT[h.s](h, prof, need);
  const rows = [
    { l: "Inkomst", req: `${multText(h.mult)} × hyran, ${kr(need)}`, you: kr(prof.inc), ok: prof.inc >= need },
    { l: "Kötid", req: h.kind === "ko" ? `${h.years} år` : "Krävs inte", you: qShort(prof.q), ok: h.kind !== "ko" || prof.q >= h.years },
    { l: "Urval", req: URVAL[h.kind] },
  ];
  return (
    <section className={"chance is-" + h.s} aria-labelledby="lv-ch">
      <div className="chance-head"><span className="chance-ic" aria-hidden="true">{React.createElement(ICON[h.s] || XIcon, { size: 17, sw: 2.6 })}</span><h3 id="lv-ch">{v.t}</h3></div>
      <p className="chance-p">{v.p}</p>
      <ul className="req">
        {rows.map((r) => (
          <li key={r.l}>
            <span className="req-l">{r.l}</span>
            <span className="req-v">{r.req}</span>
            {r.you ? (
              <span className={"you " + (r.ok ? "ok" : "no")}>
                {r.ok ? <Check size={15} sw={2.6} /> : <XIcon size={15} sw={2.6} />}
                <span className="sr">{r.ok ? "Uppfyllt, du har " : "Inte uppfyllt, du har "}</span>{r.you}
              </span>
            ) : <span />}
          </li>
        ))}
      </ul>
      <p className="chance-foot">Räknat på {kr(prof.inc)} i månaden och {qText(prof.q)} kötid.{" "}
        <button type="button" className="linkbtn" onClick={onEdit}>Ändra</button>
      </p>
    </section>
  );
}

function Gallery({ h }) {
  const pics = [[h.id, h.alt], ...(h.more || [])];
  const ref = useRef(null);
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  const many = pics.length > 1;
  const go = (n) => {
    const el = ref.current;
    if (!el) return;
    const t = Math.max(0, Math.min(pics.length - 1, n));
    el.scrollTo({ left: t * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };
  const onScroll = () => { const el = ref.current; if (el) setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); };
  return (
    <div className="gal">
      <div className="gal-track" ref={ref} onScroll={onScroll} tabIndex={many ? 0 : -1} role="group" aria-roledescription="bildspel"
        aria-label={`Bilder, ${pics.length} st. Bläddra med piltangenterna.`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); go(i + 1); }
          if (e.key === "ArrowLeft") { e.preventDefault(); go(i - 1); }
        }}>
        {pics.map(([k, alt], n) => (
          <figure className="gal-slide" key={k} aria-label={`Bild ${n + 1} av ${pics.length}`}>
            <Photo k={k} alt={alt} sizes="(max-width: 760px) 100vw, 820px" eager={n < 2} />
          </figure>
        ))}
      </div>
      {many && (
        <>
          <button type="button" className="gal-nav gal-prev" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Föregående bild"><ChevL size={20} /></button>
          <button type="button" className="gal-nav gal-next" onClick={() => go(i + 1)} disabled={i === pics.length - 1} aria-label="Nästa bild"><ChevR size={20} /></button>
          <span className="gal-count" aria-hidden="true">{i + 1} / {pics.length}</span>
        </>
      )}
    </div>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';

function ListingView({ h, prof, saved, onSave, onClose, onEdit, onWatch }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [note, setNote] = useState("");
  const [mobile] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const prev = document.activeElement;
    const html = document.documentElement;
    const sw = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    if (sw > 0) document.body.style.paddingRight = sw + "px";
    if (ref.current) ref.current.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); closeRef.current(); } };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      html.style.overflow = "";
      document.body.style.paddingRight = "";
      if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => { setNote(""); if (ref.current) ref.current.scrollTop = 0; }, [h.id]);
  const trap = (e) => {
    if (e.key !== "Tab" || !ref.current) return;
    const f = [...ref.current.querySelectorAll(FOCUSABLE)].filter((x) => x.getClientRects().length);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || a === ref.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  };
  const url = "https://bochans.se/#annons-" + h.id;
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: h.title + " – Bochans", url }); return; }
      await navigator.clipboard.writeText(url);
      setNote("Länken är kopierad.");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      setNote("Kopiera länken: " + url);
    }
  };
  const apply = () => setNote("Det här är en exempelannons, så knappen leder inte vidare än. I den riktiga tjänsten tar den dig till värdens egen ansökan.");
  const facts = [
    ["Hyra", kr(h.rent) + " /mån"],
    ["Storlek", `${h.rooms} rum, ${h.m2} m²`],
    ["Våning", h.floor],
    ["Inflytt", h.move],
    ["Kontrakt", "Förstahand, tills vidare"],
    ["I hyran ingår", "Värme och vatten"],
    ["Hyresvärd", h.host],
    ["Urval", URVAL[h.kind]],
  ];
  return (
    <div className="lv-wrap">
      <motion.div className="lv-back" onClick={onClose} aria-hidden="true"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
      <motion.div ref={ref} className="lv" role="dialog" aria-modal="true" aria-labelledby="lv-t" tabIndex={-1} onKeyDown={trap}
        initial={mobile ? { y: "100%" } : { opacity: 0, y: 28, scale: 0.98 }}
        animate={mobile ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
        exit={mobile ? { y: "100%", transition: { duration: 0.25, ease: EASE } } : { opacity: 0, y: 18, scale: 0.98, transition: { duration: 0.18 } }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}>
        <div className="lv-bar">
          <button type="button" className="lv-ic" onClick={onClose} aria-label="Stäng annonsen"><XIcon size={20} /></button>
          <div className="lv-bar-r">
            <button type="button" className="lv-ic" onClick={share} aria-label="Dela annonsen"><ShareIc size={18} /></button>
            <button type="button" className={"lv-ic" + (saved ? " on" : "")} onClick={onSave} aria-pressed={saved}
              aria-label={saved ? "Ta bort från sparade" : "Spara annonsen"}><Heart on={saved} size={18} /></button>
          </div>
        </div>
        <Gallery key={h.id} h={h} />
        <div className="lv-body">
          <div className="lv-badges">
            <Chip s={h.s} />
            {h.fresh <= 1 && <span className="lc-new lv-new">Ny</span>}
            <span className="lv-ago">Upplagd {ago(h.fresh)}</span>
          </div>
          <h2 id="lv-t" className="lv-t">{h.title}</h2>
          <p className="lv-meta">{h.area} · {h.rooms} rum · {h.m2} m² · {/av/.test(h.floor) ? "Våning " + h.floor : h.floor}</p>
          <ChanceBox h={h} prof={prof} onEdit={onEdit} />
          <h3 className="lv-h">Om lägenheten</h3>
          <p className="lv-desc">{h.desc}</p>
          <ul className="lv-feat" aria-label="Det här finns">
            {h.feat.map((f) => <li key={f}><Check size={15} sw={2.4} />{f}</li>)}
          </ul>
          <h3 className="lv-h">Fakta</h3>
          <dl className="lv-facts">
            {facts.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
          </dl>
          <div className="lv-more">
            <button type="button" className="btn btn-line btn-s" onClick={onWatch}><Bell size={16} />Bevaka liknande i {h.area}</button>
          </div>
          <p className="small lv-sample">Exempelannons. Lägenheten och kraven är påhittade, och fotona kommer från Unsplash.</p>
        </div>
        <div className="lv-cta">
          <p className={"lv-note" + (note ? "" : " lv-hint")} role="status" aria-live="polite">
            {note || (h.url ? "" : "Exempelannons. Knappen leder inte till någon värd än.")}
          </p>
          <div className="lv-cta-p"><span><b>{kr(h.rent)}</b> /mån</span><span>Inflytt {h.move}</span></div>
          {h.url ? (
            <a className="btn btn-ink" href={h.url} target="_blank" rel="noopener noreferrer">Sök hos värden<ArrowUR size={18} /></a>
          ) : (
            <button type="button" className="btn btn-ink" onClick={apply}>Sök hos värden<ArrowUR size={18} /></button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

/* ---------- formulär ---------- */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Signup({ id, cta, note, withRole, role, setRole }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle");
  const inputRef = useRef(null);
  const ok = EMAIL.test(email.trim());
  const submit = (e) => {
    e.preventDefault();
    if (!ok) {
      setState("bad");
      inputRef.current && inputRef.current.focus();
      return;
    }
    setState("busy");
    setTimeout(() => setState("done"), 600);
  };
  return (
    <AnimatePresence mode="wait" initial={false}>
      {state === "done" ? (
        <motion.div key="done" className="done" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <motion.span className="done-ic" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16 }}>
            <Check size={20} sw={2.6} />
          </motion.span>
          <div>
            <b>Tack, adressen ser rätt ut.</b>
            <p>Det här är en förhandsvisning av sidan, så inget sparas än. När sidan ligger ute på riktigt hamnar du på listan här{role === "vard" ? " som hyresvärd" : ""}.</p>
            <button type="button" className="linkbtn" onClick={() => { setEmail(""); setState("idle"); }}>Skriv en annan adress</button>
          </div>
        </motion.div>
      ) : (
        <motion.form key="form" className="form" noValidate onSubmit={submit} exit={{ opacity: 0 }}>
          {withRole && (
            <fieldset>
              <legend className="sr">Jag är</legend>
              <div className="seg seg-2">
                {[["soker", "Jag letar bostad"], ["vard", "Jag hyr ut"]].map(([k, l]) => (
                  <label key={k} className={"seg-opt" + (role === k ? " on" : "")}>
                    <input type="radio" name={"roll-" + id} value={k} checked={role === k} onChange={() => setRole(k)} />{l}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className="flabel" htmlFor={"epost-" + id}>Din mejladress</label>
          <motion.div className={"field" + (state === "bad" ? " is-bad" : "")}
            animate={state === "bad" ? { x: [0, -7, 7, -4, 4, 0] } : { x: 0 }} transition={{ duration: 0.35 }}>
            <input ref={inputRef} id={"epost-" + id} type="email" inputMode="email" autoComplete="email"
              placeholder="namn@exempel.se" value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (state === "bad" && EMAIL.test(e.target.value.trim())) setState("idle");
              }}
              onBlur={() => { if (email && !ok) setState("bad"); }}
              aria-invalid={state === "bad"} aria-describedby={state === "bad" ? "fel-" + id : "not-" + id} />
            <motion.button whileTap={{ scale: 0.97 }} className="btn btn-ink" type="submit" disabled={state === "busy"}>
              {state === "busy" ? "Ett ögonblick" : cta}
            </motion.button>
          </motion.div>
          {state === "bad"
            ? <p className="err" id={"fel-" + id}><Alert size={16} />Skriv en hel mejladress, till exempel namn@exempel.se</p>
            : <p className="small" id={"not-" + id}>{note}</p>}
        </motion.form>
      )}
    </AnimatePresence>
  );
}

/* ---------- sektioner ---------- */
function Header() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const f = () => setUp(window.scrollY > 8);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  return (
    <header className={"hdr" + (up ? " is-up" : "")}>
      <div className="hdr-in">
        <a className="logo" href="#top"><Wordmark height={24} /></a>
        <nav className="nav" aria-label="Huvudmeny">
          <a href="#lediga">Lediga lägenheter</a>
          <a href="#bevakning">Bevakning</a>
          <a href="#sa-funkar-det">Så funkar det</a>
          <a href="#vardar">För hyresvärdar</a>
        </nav>
        <a className="btn btn-ink btn-s" href="#bevakning">Skapa bevakning</a>
      </div>
    </header>
  );
}

function How() {
  const items = [
    { ic: <Layers size={22} />, h: "Alla värdar på ett ställe", p: "Kommunala bolaget, de privata köerna och de små värdarna som bara annonserar på sin egen sajt." },
    { ic: <Check size={22} />, h: "Din chans på varje annons", p: "Du kvalar in, först till kvarn eller kräver kötid. Du slipper söka i blindo." },
    { ic: <Bell size={22} />, h: "Bevakning när det gäller dig", p: "Sms eller mejl direkt när något passar, och en påminnelse innan en kö ska förnyas." },
  ];
  return (
    <section className="band band-tint" id="sa-funkar-det" aria-labelledby="h-how">
      <div className="wrap">
        <Reveal className="sec-head">
          <h2 id="h-how">Så funkar Bochans</h2>
          <p className="lead">Sedan Blockets bostadsdel stängde i november 2025 ligger hyresrätterna i Helsingborg utspridda på elva bostadsköer, portaler och värdarnas egna sajter. Vi samlar dem.</p>
        </Reveal>
        <div className="how-grid">
          {items.map((x, i) => (
            <Reveal key={x.h} className="how-card" delay={i * 0.08}>
              <span className="how-ic">{x.ic}</span>
              <h3>{x.h}</h3>
              <p>{x.p}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const NOTES = [
  { t: "nu", p: `Ny tvåa på Planteringen, ${kr(6950)}. Kräver 1 års kötid, och det har du.` },
  { t: "i går", p: "Två nya lägenheter i dina områden som du kvalar in på." },
  { t: "i söndags", p: "Påminnelse: en av dina köer ska förnyas inom 10 dagar." },
];

function Watch({ role, setRole, watchRef }) {
  return (
    <section className="band" id="bevakning" aria-labelledby="h-bev" ref={watchRef}>
      <div className="wrap split">
        <Reveal className="copy">
          <h2 id="h-bev">Vi säger till när det finns något du kan få</h2>
          <p className="lead">Säg vad du söker en gång. Vi hör bara av oss om lägenheter som passar dig och som du faktiskt kvalar in på. Det är gratis.</p>
          <div className="card watch-card" id="anmal">
            <Signup id="bev" cta="Skapa bevakning" note="Gratis. Vi mejlar bara om Bochans." withRole role={role} setRole={setRole} />
          </div>
        </Reveal>
        <Reveal className="lock" delay={0.1} role="img" aria-label="Låsskärm med tre notiser från Bochans">
          <div className="lock-date">tisdag 1 december</div>
          <div className="lock-time">07:42</div>
          {NOTES.map((x, i) => (
            <motion.div className="note" key={x.t} initial={{ opacity: 0, y: -22, scale: 0.96 }} whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.6 }} transition={{ delay: 0.35 + i * 0.5, type: "spring", stiffness: 260, damping: 22 }}>
              <AppIcon size={36} />
              <div><div className="toast-h"><b>Bochans</b><span>{x.t}</span></div><p>{x.p}</p></div>
            </motion.div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function Landlords({ onPick }) {
  const h = HOMES.find((x) => x.id === "olympia");
  return (
    <section className="band band-tint" id="vardar" aria-labelledby="h-vard">
      <div className="wrap split split-rev">
        <Reveal className="listing" role="img" aria-label="Så visas en annons hos Bochans, med bild, värdens krav och en länk till värdens egen ansökan">
          <div className="ph ph-xl"><Photo h={h} sizes="(max-width: 900px) 100vw, 560px" /><span className="lc-new listing-tag">Exempel</span></div>
          <div><Chip s="forst" /><h3>{h.title}</h3><p className="meta">{h.area} · {h.rooms} rum · {h.m2} m² · Inflytt {h.move}</p></div>
          <dl className="reqs">
            <div><dt>Hyra</dt><dd>{kr(h.rent)}</dd></div>
            <div><dt>Inkomstkrav</dt><dd>3 × hyran</dd></div>
            <div><dt>Kötid</dt><dd>Krävs inte</dd></div>
            <div><dt>Urval</dt><dd>Först till kvarn</dd></div>
          </dl>
          <span className="btn btn-ink listing-btn">Sök hos värden <ArrowUR size={18} /></span>
          <p className="small">Så ser din annons ut hos oss. Knappen skickar den som söker till din egen ansökan.</p>
        </Reveal>
        <Reveal className="copy" delay={0.1}>
          <h2 id="h-vard">Hyr du ut? Rätt sökande hittar dig.</h2>
          <p className="lead">Bochans visar din annons med dina krav och skickar den som söker vidare till din egen ansökan. Du behåller ditt system och dina regler.</p>
          <ul className="ticks">
            <li><span className="ic"><Filter size={20} /></span><div><b>Färre ansökningar som inte håller</b><span>Den som söker ser kraven innan den klickar vidare.</span></div></li>
            <li><span className="ic"><Plug size={20} /></span><div><b>Inget nytt system</b><span>Vi läser det du redan publicerar och länkar tillbaka till dig.</span></div></li>
            <li><span className="ic"><Gift size={20} /></span><div><b>Gratis att vara med från start</b><span>Säg till om du vill vara med när vi börjar i Helsingborg.</span></div></li>
          </ul>
          <a className="btn btn-ink cta-vard" href="#anmal" onClick={() => onPick("vard")}>Anmäl intresse som värd <Arrow size={18} /></a>
        </Reveal>
      </div>
    </section>
  );
}

const QA = [
  ["Kostar det något?", "Nej. Det är gratis att leta och att få bevakning."],
  ["Söker jag lägenheten via er?", "Nej, du söker alltid hos värden. Vi visar annonsen och vad som krävs, och länkar dig rätt."],
  ["Hur vet ni om jag kvalar in?", "Du fyller själv i inkomst och kötid, och vi jämför med värdens krav. Det är en vägledning. Värden gör alltid sin egen bedömning, till exempel med en kreditupplysning."],
  ["Vilka värdar är med?", "Målet är alla i Helsingborg, från de stora bolagen till värden med tio lägenheter. Vi börjar med dem som säger ja och fyller på efter hand."],
  ["Vad gör ni med min mejladress?", "Vi använder den bara för att höra av oss om Bochans. Svara på vilket mejl som helst från oss, så tar vi bort dig."],
  ["Kommer fler städer?", "Ja, men först ska det fungera riktigt bra i Helsingborg."],
];

function Faq() {
  return (
    <section className="band" id="fragor" aria-labelledby="h-faq">
      <div className="wrap">
        <Reveal as="h2" id="h-faq">Frågor och svar</Reveal>
        <div className="faq">
          {QA.map(([q, a], i) => (
            <Reveal key={q} delay={(i % 2) * 0.08 + Math.floor(i / 2) * 0.05}><h3>{q}</h3><p>{a}</p></Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="foot">
      <div className="wrap foot-grid">
        <div className="foot-brand">
          <a className="logo" href="#top"><Wordmark height={24} dark /></a>
          <p>Alla lediga hyresrätter i Helsingborg, och vilka du kan få.</p>
        </div>
        <nav aria-label="För dig som söker">
          <b>För dig som söker</b>
          <a href="#lediga">Lediga lägenheter</a>
          <a href="#bevakning">Bevakning</a>
          <a href="#sa-funkar-det">Så funkar det</a>
          <a href="#fragor">Frågor och svar</a>
        </nav>
        <nav aria-label="För hyresvärdar">
          <b>För hyresvärdar</b>
          <a href="#vardar">Synas på Bochans</a>
          <a href="#anmal">Anmäl intresse</a>
        </nav>
      </div>
      <div className="wrap foot-bottom">
        <span>© 2026 Bochans, Helsingborg</span>
        <span>Förhandsvisning. Lägenheter, krav och notiser på sidan är exempel, fotona kommer från Unsplash och formulären sparar inget än.</span>
      </div>
    </footer>
  );
}

export default function App() {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [still, setStill] = useState(false);
  const [role, setRole] = useState("soker");
  const [filters, setFilters] = useState({ area: "", rooms: "", max: "" });
  const [prof, setProfRaw] = useState({ inc: 24000, q: 0, own: false });
  // Profilen sparas i webbläsaren, så att den finns kvar nästa gång och på de andra sidorna.
  const setProf = useCallback((p) => {
    setProfRaw(p);
    try { window.localStorage.setItem(PROFILE_KEY, JSON.stringify({ inc: p.inc, q: p.q, own: !!p.own })); } catch (e) { /* privat läge */ }
  }, []);
  useEffect(() => {
    try {
      const p = JSON.parse(window.localStorage.getItem(PROFILE_KEY) || "null");
      if (p && p.inc > 0 && p.inc < 1e6 && [0, 1, 3, 5].includes(p.q)) setProfRaw({ inc: p.inc, q: p.q, own: !!p.own });
    } catch (e) { /* inget sparat */ }
  }, []);
  const [profOpen, setProfOpen] = useState(false);
  const [saved, setSaved] = useState(() => new Set());
  const [openId, setOpenId] = useState(null);
  const toggleSave = useCallback((id) => setSaved((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; }), []);
  const watchRef = useRef(null);
  const watchIn = useInView(watchRef, { amount: 0.2 });
  const [past, setPast] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { document.documentElement.classList.toggle("is-still", still); }, [still]);
  useEffect(() => {
    const onScroll = () => setPast(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const onSearch = (f, p) => {
    setFilters({ ...filters, ...f });
    if (p) setProf({ inc: p.inc || prof.inc, q: p.q, own: prof.own || !!p.inc });
    const el = document.getElementById("lediga");
    if (el) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  useEffect(() => {
    const read = () => {
      const m = window.location.hash.match(/^#annons-([a-z]+)$/);
      setOpenId(m && HOMES.some((x) => x.id === m[1]) ? m[1] : null);
    };
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    return () => { window.removeEventListener("popstate", read); window.removeEventListener("hashchange", read); };
  }, []);
  const openListing = useCallback((id) => {
    if (window.location.hash !== "#annons-" + id) window.history.pushState({ annons: id }, "", "#annons-" + id);
    setOpenId(id);
  }, []);
  const closeListing = useCallback(() => {
    if (window.history.state && window.history.state.annons) window.history.back();
    else { window.history.replaceState(null, "", window.location.pathname + window.location.search); setOpenId(null); }
  }, []);
  const afterClose = (fn) => { closeListing(); setTimeout(fn, 340); };
  const scrollToId = (id, block = "start") => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block }); };
  const editProfile = () => afterClose(() => { setProfOpen(true); scrollToId("lediga"); });
  const watchSimilar = () => afterClose(() => scrollToId("anmal", "center"));
  const lh = useMemo(() => {
    const b = HOMES.find((x) => x.id === openId);
    return b ? { ...b, ...judge(b, prof.inc, prof.q) } : null;
  }, [openId, prof]);
  const on = mounted && !reduce && !still;
  return (
    <MotionConfig reducedMotion="user">
      <MotionOn.Provider value={on}>
        <div className="shell" inert={lh ? true : undefined}>
        <Header />
        <main>
          <Hero filters={filters} prof={prof} onSearch={onSearch} still={still} setStill={setStill} onOpen={openListing} />
          <Listings filters={filters} setFilters={setFilters} prof={prof} setProf={setProf} saved={saved} toggleSave={toggleSave}
            open={profOpen} setOpen={setProfOpen} onOpen={openListing} />
          <How />
          <Watch role={role} setRole={setRole} watchRef={watchRef} />
          <Landlords onPick={setRole} />
          <Faq />
        </main>
        <Footer />
        <AnimatePresence>
          {past && !watchIn && (
            <motion.div className="dock" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}>
              <span>Gratis bevakning i Helsingborg</span>
              <a className="btn btn-ink btn-s" href="#anmal">Skapa bevakning</a>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
        <AnimatePresence>
          {lh && (
            <ListingView key="lv" h={lh} prof={prof} saved={saved.has(lh.id)} onSave={() => toggleSave(lh.id)}
              onClose={closeListing} onEdit={editProfile} onWatch={watchSimilar} />
          )}
        </AnimatePresence>
      </MotionOn.Provider>
    </MotionConfig>
  );
}
