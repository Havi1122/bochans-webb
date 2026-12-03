import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, MotionConfig, LayoutGroup, useInView, useReducedMotion } from "framer-motion";
import { Wordmark, AppIcon } from "./brand.jsx";
import { createCity, loadImage, FOCUS } from "./stad.js";
import { createCity3D, plats, hoppkostnad } from "./stad3d.js";
import { createFlygkarta, plats as flygplats, hoppkostnad as flygkostnad } from "./flygkarta.js";
import { Header, Footer } from "./ram.jsx";
import { NAMN, SAJT, ACC, ACC2 } from "./sajt.mjs";
import { kr, norm, HOMES, BYGGD, KOLLAD, tid, datum, idagISO, aktuella, ST, canGet, rank, match, omraden, fotoUrl, VARD, VARDAR } from "./hem.js";

const EASE = [0.22, 1, 0.36, 1];
const MotionOn = createContext(false);
const qText = (q) => (q === 0 ? "ingen" : q === 5 ? "5+ års" : q + " års");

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

/* ---------- annonsens bild ---------- */
// Har värden sagt ja visar vi annonsens egen bild, laddad direkt från värdens server (vi kopierar den inte).
// Saknas bilden, eller går den inte att ladda, visar vi vår teckning av kvarteret (ritas av scripts/karta.mjs).
const FOTO = { liten: [192, 192], kort: [480, 360], stor: [960, 640] };
function useFoto(h) {
  const ref = useRef(null);
  const [fel, setFel] = useState(false);
  // En bild som gick sönder innan sidan vaknade till liv ger ingen händelse, så den kontrolleras här.
  useEffect(() => { const i = ref.current; setFel(!!(i && i.complete && i.naturalWidth === 0)); }, [h.id]);
  return { ref, visa: !!h.foto && !fel, onError: () => setFel(true) };
}
const fotoAlt = (h) => `Bild från ${h.host}s annons för ${h.title}`;
const Teckning = ({ h, eager }) => (
  <img className="photo" src={`/karta/${h.id}.svg`} width="640" height="427" alt={h.alt}
    loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" />
);
function Photo({ h, eager = false, size = "kort" }) {
  const f = useFoto(h);
  if (!f.visa) return <Teckning h={h} eager={eager} />;
  const [w, hgt] = FOTO[size];
  return (
    <img ref={f.ref} className="photo" src={fotoUrl(h, w, hgt)} width={w} height={hgt} alt={fotoAlt(h)}
      loading={eager ? "eager" : "lazy"} decoding="async" draggable="false" onError={f.onError} />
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
  { id: "centrum", area: "Centrum", d: [0.712, 0.505], m: [0.632, 0.5] },
  { id: "norr", area: "Norr", d: [0.845, 0.6], m: [0.58, 0.78] },
  { id: "soder", area: "Söder", d: [0.5, 0.775], m: [0.445, 0.44] },
  { id: "tagaborg", area: "Tågaborg", d: [0.855, 0.45] },
  { id: "eneborg", area: "Eneborg", m: [0.26, 0.9] },
];
// En nål visas bara om det finns något ledigt i stadsdelen. Utan att visas visar den den senast upplagda lägenheten där.
const spots = (homes, narrow) => {
  const nyast = [...homes].sort((a, b) => a.fresh - b.fresh || a.rent - b.rent);
  return PINS.filter((p) => (narrow ? p.m : p.d))
    .map((p) => { const alla = nyast.filter((h) => norm(h.area) === norm(p.area)); return { id: p.id, at: narrow ? p.m : p.d, h: alla[0], alla }; })
    .filter((p) => p.h);
};
// Flödet: alla lediga lägenheter i stadsdelarna som syns, nyast först, och varannan stadsdel så att kameran flyger runt.
const feedOf = (pins) => {
  const ut = [];
  for (let i = 0; pins.some((p) => p.alla[i]); i++) for (const p of pins) if (p.alla[i]) ut.push({ pin: p.id, h: p.alla[i] });
  return ut;
};
// Vilken stad hjälten visar bestäms vid bygget (__RITAD__): pappersmodellen av hela staden, eller flygbilden över centrum.
// Bygget sätter in sant eller falskt direkt i koden, så att den stad som inte används inte följer med i filen.
// Fokus räknas bara som att man pekar när det syns, alltså när man går med tangentbordet. I en telefon får en knapp annars
// fokus tillbaka när en annons stängs, och då skulle flödet stå stilla tills man trycker någon annanstans.
const synligtFokus = (e) => { try { return e.target.matches(":focus-visible"); } catch (x) { return true; } };
const NARROW = "(max-width: 760px)";
const IMG = __FLYG__ ? "/img/" : "img/"; // provsidan ligger i en egen mapp och behöver hela sökvägen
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

// Så länge varje lägenhet visas. I den ritade staden räknas tiden från att nålen har kommit i bild.
const FEED_MS = __RITAD__ || __FLYG__ ? 2400 : 2600;
const FEED_VANTA = 2400; // längre än så här väntar flödet aldrig på att något ska komma i bild
// Kamerans flygning: hur långt mot stadsdelen den glider (0 = stilla, 1 = ända fram) och hur mycket den zoomar.
// Längre i höjdled, så att nålarna längst ner i staden (Söder) kommer upp i bild.
const FLY = { dragX: 0.55, dragY: 0.75, zoom: 1.16, zoomNarrow: 1.1 };
// Bläddrar mellan nålarna så länge hjälten syns och ingen håller på med något i den.
// arKlar(k): det som visas har kommit i bild. Utan den räknas tiden direkt (flygbilden, där allt redan står i bild).
// kanGa(i): kameran kan ta sig till nästa utan att bilden står tom. Tills dess står den nuvarande kvar (men aldrig länge).
function useFeed(active, count, arKlar, kanGa) {
  const [k, setK] = useState(0);
  const ga = useRef(kanGa);
  ga.current = kanGa;
  const klar = arKlar ? arKlar(k % Math.max(1, count)) : true;
  const [trott, setTrott] = useState(-1); // det k som flödet har slutat vänta på
  useEffect(() => {
    if (klar || !active) return undefined;
    const t = setTimeout(() => setTrott(k), FEED_VANTA);
    return () => clearTimeout(t);
  }, [klar, active, k]);
  const igang = active && (klar || trott === k);
  useEffect(() => {
    if (!igang || count < 2) return undefined;
    const start = performance.now();
    let t = 0;
    const steg = () => {
      if (!ga.current || ga.current((k + 1) % count) || performance.now() - start > FEED_MS + 8000) setK((x) => (x + 1) % count);
      else t = setTimeout(steg, 180);
    };
    t = setTimeout(steg, FEED_MS);
    return () => clearTimeout(t);
  }, [igang, k, count]);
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

function City({ pins, shown, current, narrow, ute, onHover, onOpen, onLive }) {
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
  moving.current = on;
  useEffect(() => { setReady(true); }, []);

  // Nålarna följer med husen de står på när kameran rör sig och flyger.
  const place = useCallback((px, py, box, v) => {
    for (const p of placed.current) {
      const el = els.current[p.id];
      if (!el) continue;
      const x = ((p.u + p.k * px - v.cu) * v.z + 0.5 - p.u) * box.w;
      const y = ((p.v + p.k * py - v.cv) * v.z + 0.5 - p.v) * box.h;
      el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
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
        const [photo, depth] = await Promise.all([loadImage(`${IMG}stad-foto-${need > 1900 ? 2000 : need > 1250 ? 1600 : 1000}.webp`), loadImage(IMG + "stad-djup.webp")]);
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
    placed.current = pins.map((p) => ({ id: p.id, u: p.at[0], v: p.at[1], k: -(c.depthAt(p.at[0], p.at[1]) - FOCUS) }));
    const big = LENS.on * (narrow ? 1.25 : 1);
    for (let i = 0; i < PINS.length; i++) {
      const p = pins[i];
      if (p) c.lens(i, p.at[0], p.at[1], p.id === shown ? big : LENS.idle, 1);
      else c.lens(i, 0.5, 0.5, 0, 0);
    }
    // Kameran flyger sakta mot stadsdelen som visas, en bit på vägen, och zoomar in lite.
    const cur = pins.find((p) => p.id === shown);
    if (on && cur) c.fly(0.5 + (cur.at[0] - 0.5) * FLY.dragX, 0.5 + (cur.at[1] - 0.5) * FLY.dragY, narrow ? FLY.zoomNarrow : FLY.zoom);
    else c.fly(0.5, 0.5, 1);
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
      const [u, v] = c.toImage((e.clientX - s.left) / s.width, (e.clientY - s.top) / s.height);
      c.lens(MOUSE, u, v, LENS.mouse, 1, true);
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
    <div className={"hero-media foto" + (ute ? " ute" : "")} ref={media}>
      <div className="scene" ref={scene} aria-hidden="true">
        <img ref={ink} className="scene-ink" src={IMG + "stad-linje-1600.webp"}
          srcSet={`${IMG}stad-linje-1000.webp 1000w, ${IMG}stad-linje-1600.webp 1600w, ${IMG}stad-linje-2000.webp 2000w`}
          sizes="(max-width: 760px) 75vw, (max-width: 1378px) 108vw, 1488px" width="2000" height="1000" alt=""
          fetchpriority="high" decoding="async" draggable="false" />
      </div>
      <canvas ref={cv} className={"city-cv" + (live ? " live" : "")} aria-hidden="true" />
      <div className="hero-shade" aria-hidden="true" />
      {ready && (
        <ul className="scene pins" aria-label="Lediga lägenheter, utsatta i staden">
          {pins.map((p, n) => {
            const h = shown === p.id && current ? current : p.h;
            const Ico = ICON[h.s];
            return (
              <li key={p.id} className={"pin" + (shown === p.id ? " on" : "")} ref={(el) => { els.current[p.id] = el; }}
                style={{ "--u": p.at[0], "--v": p.at[1] }}>
                <motion.a className="pin-a" href={"#annons-" + h.id} initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 + n * 0.12, type: "spring", stiffness: 420, damping: 26 }}
                  onClick={(e) => { e.preventDefault(); onOpen(h.id); }}
                  onPointerEnter={(e) => { if (e.pointerType === "mouse") onHover(p.id); }} onPointerLeave={() => onHover(null)}
                  onFocus={(e) => { if (synligtFokus(e)) onHover(p.id); }} onBlur={() => onHover(null)}>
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

/* ---------- den ritade staden: hela Helsingborg i tusch, med färg på husen där det finns ledigt ---------- */
const MITT = [56.0462, 12.6945]; // Stortorget, där flygturen börjar
// Flygturen stannar vid ett hus i taget. Lägenheter i samma hus, eller i husen alldeles intill, delar på ett stopp:
// det visar den som ligger först i listan (bäst chans) och säger hur många fler som finns där.
// Turen börjar i centrum och går sedan alltid till det stopp som ligger bäst till för kameran, så att den glider korta bitar.
const tur = (homes, plats, hoppkostnad) => {
  const kvar = [];
  for (const h of homes) {
    if (!h.lat || !h.lng) continue;
    const xy = plats(h.lat, h.lng), s = kvar.find((a) => Math.hypot(a.xy[0] - xy[0], a.xy[1] - xy[1]) < 45);
    if (s) { s.alla.push(h); s.lagst = Math.min(s.lagst, h.rent); } else kvar.push({ h, xy, alla: [h], lagst: h.rent });
  }
  const ut = [];
  let p = plats(MITT[0], MITT[1]);
  while (kvar.length) {
    let b = 0, d = Infinity;
    kvar.forEach((a, i) => { const e = hoppkostnad(p, a.xy); if (e < d) { d = e; b = i; } });
    const [n] = kvar.splice(b, 1);
    ut.push(n);
    p = n.xy;
  }
  return ut;
};

function Stad({ tour, k, narrow, onOpen, onLive, onHold, onVisad, onUtan }) {
  const on = useContext(MotionOn);
  const media = useRef(null);
  const cv = useRef(null);
  const city = useRef(null);
  const nal = useRef(null);
  const [motor, setMotor] = useState(false); // motorn finns
  const [live, setLive] = useState(false);   // staden är ritad
  const cur = tour[k];
  // Nålen byter hus strax efter kameran, så att den gamla hinner tona bort där den står.
  const [vis, setVis] = useState(k);
  useEffect(() => {
    if (vis === k) return undefined;
    const t = setTimeout(() => setVis(k), on ? 170 : 0);
    return () => clearTimeout(t);
  }, [k, vis, on]);
  const stopp = tour[vis] || cur;
  const stoppRef = useRef(stopp);
  stoppRef.current = stopp;
  const byter = useRef(false);
  byter.current = vis !== k;
  const moving = useRef(on);
  moving.current = on;

  // Nålen står på huset och följer med när kameran rör sig. Den visas först när huset står så att den får plats i bild.
  const place = useCallback(() => {
    const el = nal.current, c = city.current, a = stoppRef.current;
    if (!el || !c || !a) return;
    const syns = el.classList.contains("syns"), p = c.nal(a.h.id, a.xy[0], a.xy[1], syns ? 36 : 0);
    if (p) el.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,0)`;
    const visa = !!p && p[2] && !byter.current;
    if (visa !== syns) { el.classList.toggle("syns", visa); if (visa) onVisad(a.h.id); }
  }, [onVisad]);

  // Horisonten ligger strax under texten, och huset som visas står en bit ner i den del av staden som syns.
  const layout = useCallback(() => {
    const c = city.current, m = media.current;
    if (!c || !m) return;
    const r = m.getBoundingClientRect(), copy = m.parentElement.querySelector(".hero-copy");
    const topp = copy ? Math.max(0, copy.getBoundingClientRect().bottom - r.top) : 0;
    const smal = r.width < 760, f = r.width * (smal ? 0.9 : 0.72);
    // Huset står en bit ner i den del av staden som syns under texten utan att man skrollar. På små skärmar är den delen låg,
    // och då står huset så högt det går utan att nålen täcker texten.
    const botten = Math.min(r.height, window.innerHeight - (r.top + window.scrollY));
    const ay = Math.min(r.height - 40, Math.max(topp + 150, topp + (botten - topp) * 0.62));
    // Horisonten ligger alltid lika långt ovanför huset, så att kameran ser det på samma avstånd på alla skärmar.
    c.bild({ f, hor: ay - f * (smal ? 0.64 : 0.33), ax: r.width / 2, ay, hojd: smal ? 120 : 92, lut: smal ? 5 : 6, topp, botten: Math.max(botten, ay + 40) });
  }, []);

  // Starta när webbläsaren har en lugn stund. Utan WebGL, eller med datasparläge, blir ytan under texten tom,
  // och då säger staden till (onUtan) så att lägenheterna i kortet bläddrar ändå.
  useEffect(() => {
    if (navigator.connection && navigator.connection.saveData) { onUtan(); return undefined; }
    let dead = false;
    let made = null;
    const boot = () => {
      if (dead) return;
      made = createCity3D({ canvas: cv.current, media: media.current, farg: [ACC, ACC2], onFrame: place,
        onKlar: () => { if (!dead) { setLive(true); onLive(true); } }, onTappad: () => { if (!dead) { setLive(false); onLive(false); onUtan(); } } });
      if (!made) { onUtan(); return; }
      city.current = made;
      setMotor(true);
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(boot, { timeout: 1200 }) : setTimeout(boot, 200);
    return () => {
      dead = true;
      if (window.cancelIdleCallback && window.requestIdleCallback) window.cancelIdleCallback(idle); else clearTimeout(idle);
      if (made) made.destroy();
      city.current = null;
    };
  }, [place, onLive, onUtan]);

  useEffect(() => {
    if (!motor) return undefined;
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(media.current);
    const copy = media.current.parentElement.querySelector(".hero-copy");
    if (copy) ro.observe(copy);
    return () => ro.disconnect();
  }, [motor, layout]);

  // Husen med en ledig lägenhet får färg.
  useEffect(() => {
    if (!motor || !city.current) return;
    const alla = [];
    for (const a of tour) for (const h of a.alla) { const xy = plats(h.lat, h.lng); alla.push({ id: h.id, x: xy[0], y: xy[1] }); }
    city.current.ledigt(alla);
  }, [motor, tour]);

  // Kameran flyger till lägenheten som visas, och kartan kring nästa laddas i förväg.
  const first = useRef(true);
  useEffect(() => {
    const c = city.current;
    if (!motor || !c || !cur) return;
    c.mal(cur.xy[0], cur.xy[1], first.current || !on);
    first.current = false;
    const nasta = tour[(k + 1) % tour.length];
    if (nasta) {
      c.forbered(nasta.xy[0], nasta.xy[1]);
      if (nasta.h.foto) { const bild = new Image(); bild.src = fotoUrl(nasta.h, FOTO.liten[0], FOTO.liten[1]); } // nästa bild hämtas i förväg, så att bubblan inte står tom
    }
    if (!on) c.snap();
  }, [motor, cur, k, tour, on]);

  useEffect(() => { if (motor && city.current) city.current.orbit(on); }, [motor, on]);

  // När nålen har bytt hus, eller när staden står stilla, ställs den på plats direkt i stället för vid nästa bild.
  useLayoutEffect(() => {
    const c = city.current;
    if (live && c) place();
  }, [live, vis, k, place]);

  // Muspekaren och skrollningen flyttar kameran en aning, så att husen rör sig mot varandra.
  useEffect(() => {
    const c = city.current;
    const card = media.current && media.current.parentElement;
    if (!motor || !c || !card) return undefined;
    const move = (e) => {
      if (e.pointerType !== "mouse" || !moving.current) return;
      const m = media.current.getBoundingClientRect();
      c.tilt(((e.clientX - m.left) / m.width - 0.5) * 28, -((e.clientY - m.top) / m.height - 0.5) * 8);
    };
    const leave = () => c.tilt(0, 0);
    const scroll = () => {
      if (!moving.current) return;
      const m = media.current.getBoundingClientRect();
      c.scroll(Math.max(0, Math.min(1, -m.top / Math.max(1, m.height))) * 0.45);
    };
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", scroll);
    };
  }, [motor]);

  const h = stopp && stopp.h;
  const Ico = h && ICON[h.s];
  return (
    <div className="hero-media stad" ref={media}>
      <canvas ref={cv} className={"city-cv" + (live ? " live" : "")} aria-hidden="true" />
      <div className="hero-shade" aria-hidden="true" />
      {live && h && (
        <div className="pin on lnal" ref={nal}>
          <a key={h.id} className="pin-a lnal-a" href={"#annons-" + h.id} onClick={(e) => { e.preventDefault(); onOpen(h.id); }}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") onHold(true); }} onPointerLeave={() => onHold(false)}
            onFocus={(e) => { if (synligtFokus(e)) onHold(true); }} onBlur={() => onHold(false)}>
            <span className="ph lnal-f"><Photo h={h} eager size="liten" /></span>
            <span className="pin-l">
              {Ico && <Ico size={13} sw={2.6} />}
              <span className="sr">{h.title}, {h.area}, </span>
              {stopp.alla.length > 1
                ? <>{stopp.alla.length} lediga<span className="pin-fr"> från {kr(stopp.lagst)}</span></>
                : <><span className="sr">{h.rooms} rum, </span>{kr(h.rent)}<span className="sr">, {ST[h.s].label}</span></>}
            </span>
            <span className="pin-d" />
          </a>
        </div>
      )}
    </div>
  );
}

/* ---------- flygkartan: hela Helsingborg tecknad efter flygfoto, med färg där det finns ledigt ---------- */
// riktning: åt vilket håll kameran tittar (grader från norr). intro: så länge flygbilden över centrum minst visas innan flygturen
// tar vid. dröj: tar kartan längre tid än så att laddas börjar flygbilden bläddra själv så länge, som den gör utan flygkartan.
const FLYG = { riktning: 255, intro: 2200, dröj: 12000, bas: "/flyg/" };
// Prov med en annan stads karta (sätts av bygget, se build.mjs): lägenheterna flyttas från fran till till och trycks ihop
// med skala, så att flygturen går att visa innan Helsingborgs egna rutor finns. Provskripten kan också sätta det i webbläsaren.
const FLYGPROV = (typeof window !== "undefined" && window.__flygprov) || __FLYGPROV__;
const paKartan = (lat, lng) => {
  if (!FLYGPROV) return flygplats(lat, lng);
  const { fran, till, skala } = FLYGPROV, k = Math.cos((fran[0] * Math.PI) / 180) / Math.cos((till[0] * Math.PI) / 180);
  return flygplats(till[0] + (lat - fran[0]) * skala, till[1] + (lng - fran[1]) * skala * k);
};
// Felsökningsraden under hjälten: skriver ut vad kartan gör och i vilken telefon, så att en skärmbild räcker för att se var det tar stopp.
const enhet = () => {
  const u = navigator.userAgent, m = (re) => (u.match(re) || [])[1], c = navigator.connection;
  const os = m(/(?:iPhone|CPU) OS (\d+_\d+)/) ? "iOS " + m(/(?:iPhone|CPU) OS (\d+_\d+)/).replace("_", ".") : m(/Android (\d+)/) ? "Android " + m(/Android (\d+)/) : /Mac OS X/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : "annat system";
  const br = m(/CriOS\/(\d+)/) ? "Chrome " + m(/CriOS\/(\d+)/) : m(/FxiOS\/(\d+)/) ? "Firefox " + m(/FxiOS\/(\d+)/) : m(/SamsungBrowser\/(\d+)/) ? "Samsung " + m(/SamsungBrowser\/(\d+)/)
    : m(/Chrome\/(\d+)/) ? "Chrome " + m(/Chrome\/(\d+)/) : m(/Version\/(\d+\.\d+).*Safari/) ? "Safari " + m(/Version\/(\d+\.\d+).*Safari/) : /AppleWebKit/.test(u) ? "webbvy i en app" : "annan webbläsare";
  return os + ", " + br + ", " + window.innerWidth + "×" + window.innerHeight + " @" + Math.round((window.devicePixelRatio || 1) * 100) / 100 + (c ? ", nät " + (c.effectiveType || "?") + (c.saveData ? " med datasparläge" : "") : "");
};
function Diag({ lage, hero }) {
  const [rad, setRad] = useState("");
  const fel = useRef("");
  useEffect(() => {
    const onFel = (e) => { if (!fel.current) fel.current = String(e.message || (e.reason && e.reason.message) || e.reason || "okänt fel").slice(0, 140); };
    window.addEventListener("error", onFel);
    window.addEventListener("unhandledrejection", onFel);
    return () => { window.removeEventListener("error", onFel); window.removeEventListener("unhandledrejection", onFel); };
  }, []);
  useEffect(() => {
    const skriv = () => {
      const s = lage.current ? lage.current() : null;
      const karta = !s ? "" : s.rutor + " rutor" + (s.fel ? ", " + s.fel + " fel" : "") + (s.ko ? ", " + s.ko + " kvar" : "") + (s.lugn ? ", lugnt läge" : "") + (s.bitmap ? "" : ", bildelement") + (s.gra ? "" : ", färgformat")
        + ", yta " + s.yta + (s.sista ? ", senaste felet: " + s.sista : "");
      setRad([hero, karta, fel.current ? "skriptfel: " + fel.current : "", enhet()].filter(Boolean).join(" · "));
    };
    skriv();
    const t = setInterval(skriv, 700);
    return () => clearInterval(t);
  }, [lage, hero]);
  return <p className="hero-diag" aria-hidden="true">{rad}</p>;
}
const flygtur = (homes) => tur(homes, paKartan, (a, b) => flygkostnad(a, b, FLYGPROV ? FLYGPROV.riktning : FLYG.riktning));

function Flyg({ tour, k, narrow, visas, onOpen, onLive, onHold, onVisad, onKarta, onUtan, redo, lage }) {
  const on = useContext(MotionOn);
  const media = useRef(null);
  const cv = useRef(null);
  const karta = useRef(null);
  const nal = useRef(null);
  const [motor, setMotor] = useState(false); // motorn finns
  const [live, setLive] = useState(false);   // kartan är ritad
  const cur = tour[k];
  // Nålen byter plats strax efter kameran, så att den gamla hinner tona bort där den står.
  const [vis, setVis] = useState(k);
  useEffect(() => {
    if (vis === k) return undefined;
    const t = setTimeout(() => setVis(k), on ? 170 : 0);
    return () => clearTimeout(t);
  }, [k, vis, on]);
  const stopp = tour[vis] || cur;
  const stoppRef = useRef(stopp);
  stoppRef.current = stopp;
  const byter = useRef(false);
  byter.current = vis !== k;
  const moving = useRef(on);
  moving.current = on;
  const turRef = useRef(tour);
  turRef.current = tour;

  // Nålen står på huset och följer med när kameran rör sig. Den visas först när huset står så att den får plats i bild.
  const place = useCallback(() => {
    const el = nal.current, c = karta.current, a = stoppRef.current;
    if (!el || !c || !a) return;
    const syns = el.classList.contains("syns"), p = c.nal(a.xy[0], a.xy[1], syns ? 36 : 0);
    if (p) el.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,0)`;
    const visa = !!p && p[2] && !byter.current;
    if (visa !== syns) { el.classList.toggle("syns", visa); if (visa) onVisad(a.h.id); }
  }, [onVisad]);

  // Huset som visas står en bit ner i den del av kartan som syns under texten, och ses lika nära på alla skärmar.
  const layout = useCallback(() => {
    const c = karta.current, m = media.current;
    if (!c || !m) return;
    const r = m.getBoundingClientRect(), copy = m.parentElement.querySelector(".hero-copy");
    const topp = copy ? Math.max(0, copy.getBoundingClientRect().bottom - r.top) : 0;
    const smal = r.width < 760, f = r.width * (smal ? 0.9 : 0.72);
    const botten = Math.min(r.height, window.innerHeight - (r.top + window.scrollY));
    const ay = Math.min(r.height - 40, Math.max(topp + 150, topp + (botten - topp) * 0.62));
    c.bild({ f, hor: ay - f * (smal ? 0.85 : 0.52), ax: r.width / 2, ay, mpp: smal ? 0.6 : 0.42, lut: smal ? 14 : 10, topp, botten: Math.max(botten, ay + 40) });
  }, []);

  useEffect(() => {
    let dead = false;
    const made = createFlygkarta({ canvas: cv.current, media: media.current, bas: FLYGPROV ? FLYGPROV.bas : FLYG.bas, farg: [ACC, ACC2],
      riktning: FLYGPROV ? FLYGPROV.riktning : FLYG.riktning, onFrame: place,
      onKarta: () => { if (!dead) onKarta((lat, lng) => { const p = paKartan(lat, lng); return made.finns(p[0], p[1]); }); },
      onKlar: () => { if (!dead) { setLive(true); onLive(true); } }, onTappad: (varfor) => { if (!dead) { setLive(false); onLive(false); onUtan(varfor); } } });
    if (!made) { onUtan(createFlygkarta.fel || "kartan gick inte att starta"); return undefined; }
    karta.current = made;
    redo.current = (i) => { const a = turRef.current[i]; return !a || made.forbered(a.xy[0], a.xy[1]); };
    if (lage) lage.current = () => made.status();
    setMotor(true);
    return () => { dead = true; redo.current = null; if (lage) lage.current = null; made.destroy(); karta.current = null; };
  }, [place, onLive, onKarta, onUtan, redo, lage]);

  useEffect(() => {
    if (!motor) return undefined;
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(media.current);
    const copy = media.current.parentElement.querySelector(".hero-copy");
    if (copy) ro.observe(copy);
    return () => ro.disconnect();
  }, [motor, layout]);

  // Varje stopp på turen får en färgfläck.
  useEffect(() => {
    if (motor && karta.current) karta.current.ledigt(tour.map((a) => ({ id: a.h.id, x: a.xy[0], y: a.xy[1] })));
  }, [motor, tour]);

  // Kameran tar sig till lägenheten som visas, och bilden till nästa hämtas i förväg.
  const first = useRef(true);
  useEffect(() => {
    const c = karta.current;
    if (!motor || !c || !cur) return;
    c.mal(cur.xy[0], cur.xy[1], first.current || !on);
    c.visa(cur.h.id);
    first.current = false;
    const nasta = tour[(k + 1) % tour.length];
    if (nasta && nasta.h.foto) { const bild = new Image(); bild.src = fotoUrl(nasta.h, FOTO.liten[0], FOTO.liten[1]); }
    if (!on) c.snap();
  }, [motor, cur, k, tour, on]);

  useEffect(() => { if (motor && karta.current) karta.current.orbit(on && visas); }, [motor, on, visas]);

  useLayoutEffect(() => {
    if (live && karta.current) place();
  }, [live, vis, k, place]);

  // Muspekaren och skrollningen flyttar kameran en aning.
  useEffect(() => {
    const c = karta.current;
    const card = media.current && media.current.parentElement;
    if (!motor || !c || !card) return undefined;
    const move = (e) => {
      if (e.pointerType !== "mouse" || !moving.current) return;
      const m = media.current.getBoundingClientRect();
      c.tilt(((e.clientX - m.left) / m.width - 0.5) * 44, -((e.clientY - m.top) / m.height - 0.5) * 12);
    };
    const leave = () => c.tilt(0, 0);
    const scroll = () => {
      if (!moving.current) return;
      const m = media.current.getBoundingClientRect();
      c.scroll(Math.max(0, Math.min(1, -m.top / Math.max(1, m.height))) * 0.45);
    };
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", scroll);
    };
  }, [motor]);

  const h = stopp && stopp.h;
  const Ico = h && ICON[h.s];
  return (
    <div className={"hero-media flyg" + (visas ? " visas" : "")} ref={media}>
      <canvas ref={cv} className={"city-cv" + (live ? " live" : "")} aria-hidden="true" />
      <div className="hero-shade" aria-hidden="true" />
      {live && visas && h && (
        <div className="pin on lnal" ref={nal}>
          <a key={h.id} className="pin-a lnal-a" href={"#annons-" + h.id} onClick={(e) => { e.preventDefault(); onOpen(h.id); }}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") onHold(true); }} onPointerLeave={() => onHold(false)}
            onFocus={(e) => { if (synligtFokus(e)) onHold(true); }} onBlur={() => onHold(false)}>
            <span className="ph lnal-f"><Photo h={h} eager size="liten" /></span>
            <span className="pin-l">
              {Ico && <Ico size={13} sw={2.6} />}
              <span className="sr">{h.title}, {h.area}, </span>
              {stopp.alla.length > 1
                ? <>{stopp.alla.length} lediga<span className="pin-fr"> från {kr(stopp.lagst)}</span></>
                : <><span className="sr">{h.rooms} rum, </span>{kr(h.rent)}<span className="sr">, {ST[h.s].label}</span></>}
            </span>
            <span className="pin-d" />
          </a>
        </div>
      )}
    </div>
  );
}

function FloatCard({ h, onOpen, onHold }) {
  const first = useRef(true);
  const delay = first.current ? 1.1 : 0.05;
  useEffect(() => { first.current = false; }, []);
  if (!h) return null;
  return (
    <AnimatePresence mode="wait">
      <motion.div key={h.id} className="float" onPointerEnter={(e) => { if (e.pointerType === "mouse") onHold(true); }} onPointerLeave={() => onHold(false)}
        initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
        transition={{ delay, type: "spring", stiffness: 260, damping: 24 }}>
        <div className="ph float-ph"><Photo h={h} eager size="liten" />{h.fresh === 0 && <span className="lc-new">Ny i dag</span>}</div>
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

function Hero({ homes, filters, prof, onSearch, still, setStill, onOpen }) {
  const on = useContext(MotionOn);
  const cardRef = useRef(null);
  const seen = useInView(cardRef, { amount: 0.3 });
  const narrow = useNarrow();
  const tour = useMemo(() => (__RITAD__ ? tur(homes, plats, hoppkostnad) : []), [homes]);
  const pins = useMemo(() => (__RITAD__ ? [] : spots(homes, narrow)), [homes, narrow]);
  // Flygkartan (bara när sajten är byggd med den): hjälten börjar med flygbilden över centrum, och när kartan har laddat
  // i bakgrunden tar flygturen över hela staden vid. Går kartan inte att visa ligger flygbilden kvar som förut.
  const [flygPa, setFlygPa] = useState(false);      // kartan laddas
  const [flygDod, setFlygDod] = useState(false);    // kartan gick inte att visa här: försök inte igen
  const [tacker, setTacker] = useState(null);       // säger om en plats finns på kartan
  const [flygklar, setFlygklar] = useState(false);  // kartans första bild är ritad
  const [fas, setFas] = useState("intro");          // intro (flygbilden), byt (flygbilden tonar bort), flyg
  const flygstopp = useMemo(() => (__FLYG__ && tacker ? flygtur(homes.filter((h) => h.lat && h.lng && tacker(h.lat, h.lng))) : []), [homes, tacker]);
  const flyger = __FLYG__ && fas !== "intro";
  const redo = useRef(null);
  const feed = useMemo(() => (__RITAD__ ? tour.map((a) => ({ pin: a.h.id, h: a.h })) : flyger ? flygstopp.map((a) => ({ pin: a.h.id, h: a.h })) : feedOf(pins)),
    [tour, pins, flyger, flygstopp]);
  const [hover, setHover] = useState(null);   // nålen man pekar på eller har fokus på
  const [hold, setHold] = useState(false);    // pekar på kortet
  const [busy, setBusy] = useState(false);    // är i sökfältet
  const [colour, setColour] = useState(false); // staden ritas med färg (kräver WebGL)
  const [visad, setVisad] = useState(null);    // lägenheten vars nål står i bild i den ritade staden
  const [utan, setUtan] = useState(false);     // den ritade staden går inte att visa här
  const onUtan = useCallback(() => setUtan(true), []);
  // Den ritade staden bläddrar först när den syns, och räknar tiden från att nålen har kommit i bild.
  // Medan kartan laddas står flygbilden stilla med en lägenhet. Den bläddrar inte mellan sina få ställen: det gör flygturen sedan.
  const [trott, setTrott] = useState(false);        // kartan dröjer
  const stilla = __FLYG__ && fas === "intro" && !flygDod && !trott;
  const [k, setK] = useFeed(on && seen && !hover && !hold && !busy && !stilla && (!__RITAD__ || colour || utan), feed.length,
    (__RITAD__ && !utan) || flyger ? (i) => (feed[i] || {}).pin === visad : null, flyger ? (i) => !redo.current || redo.current(i) : null);
  const onKarta = useCallback((fn) => setTacker(() => fn), []);
  const lage = useRef(null);                        // frågar kartan om läget, för felsökningsraden
  const [flygFel, setFlygFel] = useState("");       // varför kartan inte visas
  const [diag, setDiag] = useState(false);          // felsökningsraden: på provsidan, eller med ?diag i adressen
  useEffect(() => { if (__FLYG__ && (FLYGPROV || /[?&]diag\b/.test(window.location.search))) setDiag(true); }, []);
  const flygUtan = useCallback((varfor) => { setFlygklar(false); setFas("intro"); setFlygPa(false); setFlygDod(true); setFlygFel(typeof varfor === "string" && varfor ? varfor : "kartan gick inte att visa"); }, []);
  // Kartan börjar laddas en stund efter att sidan har visats, så att den inte tävlar med resten av sidan.
  useEffect(() => {
    if (!__FLYG__ || flygPa || flygDod || !on || !seen) return undefined;
    const c = navigator.connection;
    if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) { setFlygDod(true); setFlygFel(c.saveData ? "datasparläge är på i telefonen" : "nätet är för långsamt (" + c.effectiveType + ")"); return undefined; } // datasparläge eller mycket långsamt nät: ingen karta
    const t = setTimeout(() => setFlygPa(true), 500);
    return () => clearTimeout(t);
  }, [flygPa, flygDod, on, seen]);
  useEffect(() => {
    if (!__FLYG__ || fas !== "intro" || flygDod || trott || !on || !seen) return undefined;
    const t = setTimeout(() => setTrott(true), FLYG.dröj);
    return () => clearTimeout(t);
  }, [fas, flygDod, trott, on, seen]);
  // När kartan är ritad och flygbilden har visats en stund tonar flygbilden bort, och flygturen börjar.
  const sedd = useRef(0);
  useEffect(() => { if (seen && !sedd.current) sedd.current = performance.now(); }, [seen]);
  useEffect(() => {
    if (!__FLYG__ || fas !== "intro" || !flygklar || !flygstopp.length || !on || !seen || hover || hold || busy) return undefined;
    const t = setTimeout(() => { setK(0); setFas("byt"); }, Math.max(300, FLYG.intro - (performance.now() - sedd.current)));
    return () => clearTimeout(t);
  }, [fas, flygklar, flygstopp, on, seen, hover, hold, busy, setK]);
  useEffect(() => {
    if (fas !== "byt") return undefined;
    const t = setTimeout(() => setFas("flyg"), 900);
    return () => clearTimeout(t);
  }, [fas]);
  // Nålen man pekar på blir den som visas, och flödet fortsätter därifrån när man släpper den.
  const onHover = useCallback((id) => {
    setHover(id);
    const i = id ? feed.findIndex((f) => f.pin === id) : -1;
    if (i >= 0) setK(i);
  }, [feed, setK]);
  const shown = feed[k] && feed[k].pin;
  const diagrad = !diag ? "" : "byggd " + __BYGGD__ + " " + __BYGGTID__ + " · " + (flygDod ? "kartan är av: " + flygFel
    : fas === "flyg" ? "flyger" : fas === "byt" ? "byter till kartan"
    : !flygPa ? "väntar med kartan" + (!seen ? " (hjälten syns inte)" : !on ? " (rörelser är pausade)" : "")
    : !tacker ? "hämtar kartans index" : !flygstopp.length ? "inga lägenheter ligger på kartan" : !flygklar ? "ritar kartan"
    : "kartan är ritad" + (hover ? ", men en nål pekas på" : hold ? ", men kortet hålls" : busy ? ", men sökfältet har fokus" : !seen ? ", men hjälten syns inte" : !on ? ", men rörelser är pausade" : ", byter strax"))
    + " · " + flygstopp.length + " stopp";
  const curH = feed[k] && feed[k].h;
  return (
    <section className="hero" id="top" aria-labelledby="h1">
      <div className="hero-card" ref={cardRef}>
        <div className="hero-copy" onFocus={() => setBusy(true)} onBlur={() => setBusy(false)}>
          <h1 id="h1"><Words text="Vilka hyresrätter kan du få i Helsingborg?" /></h1>
          <p className="hero-sub fade">Vi hämtar lediga lägenheter direkt från värdarna. Fyll i inkomst och kötid, så ser du vilka du kvalar in på.</p>
          <SearchBar filters={filters} prof={prof} onSearch={onSearch} />
          <p className="hero-free fade">Gratis och utan abonnemang. Ansökan gör du direkt hos värden.</p>
        </div>
        <FloatCard h={curH} onOpen={onOpen} onHold={setHold} />
        {__FLYG__ && flygPa && <Flyg tour={flygstopp} k={flyger ? k : 0} narrow={narrow} visas={flyger} onOpen={onOpen} onLive={setFlygklar} onHold={setHold}
          onVisad={setVisad} onKarta={onKarta} onUtan={flygUtan} redo={redo} lage={lage} />}
        {__RITAD__
          ? <Stad tour={tour} k={k} narrow={narrow} onOpen={onOpen} onLive={setColour} onHold={setHold} onVisad={setVisad} onUtan={onUtan} />
          : fas !== "flyg" && <City pins={flyger ? [] : pins} shown={flyger ? null : shown} current={flyger ? null : curH} narrow={narrow} ute={flyger} onHover={onHover} onOpen={onOpen} onLive={setColour} />}
        <div className="hero-foot">
          <button type="button" className="still-btn" onClick={() => setStill(!still)}>
            {still ? <Play size={18} /> : <Pause size={18} />}
            <span className="sr">{still ? "Starta rörelserna" : "Pausa rörelserna"}</span>
          </button>
          <p className={"hero-note" + (feed.length ? " acc-dot" : "")}>{colour && feed.length ? (__RITAD__ ? "Gröna hus har en ledig lägenhet. " : "Färgen visar var det finns ledigt. ") : ""}{homes.length} lediga i dag.</p>
          {flyger && (FLYGPROV ? <span className="hero-kalla">{FLYGPROV.kalla}</span> : <a className="hero-kalla" href="/om/#bilderna">Flygfoto: Helsingborgs stad</a>)}
        </div>
      </div>
      {__FLYG__ && diag && <Diag lage={lage} hero={diagrad} />}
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
const PROFILE_KEY = "lediq-profil";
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
          aria-label={(saved ? "Ta bort " : "Spara ") + h.title + " från sparade"} onClick={onSave}>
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
        <p className="lc-host">{h.host}{h.sista ? " · Sista dag " + datum(h.sista) : ""}</p>
      </div>
    </article>
  );
}

function Listings({ homes, filters, setFilters, prof, setProf, saved, toggleSave, open, setOpen, onOpen }) {
  const [sort, setSort] = useState("chans");
  const [only, setOnly] = useState(false);
  const [all, setAll] = useState(false);
  const list = useMemo(() => rank(homes, prof.inc, prof.q, sort), [homes, prof, sort]);
  const areas = useMemo(() => omraden(homes).slice(0, 12), [homes]);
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
          <p className="l-count" aria-live="polite"><b>{shown.length}</b> lediga{filters.area ? ` som matchar ”${filters.area}”` : " i Helsingborg"}, <span className="acc-mark"><b>{can}</b> kan du söka</span></p>
        </div>
        <div className="chips-row" role="group" aria-label="Välj område">
          <button type="button" aria-pressed={!filters.area} onClick={() => setFilters({ ...filters, area: "" })}>Alla områden</button>
          {areas.map((a) => (
            <button type="button" key={a} aria-pressed={norm(filters.area) === norm(a)} onClick={() => setFilters({ ...filters, area: a })}>{a}</button>
          ))}
        </div>
        <div className="tools">
          <button type="button" className="prof-btn" aria-expanded={open} aria-controls="profil" onClick={() => setOpen(!open)}>
            <span className="prof-ic"><User size={18} /></span>
            <span>Din chans räknas på <b>{kr(prof.inc)}</b> i månaden före skatt och <b>{qText(prof.q)}</b> kötid</span>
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
                  <legend>Din kötid hos Helsingborgshem</legend>
                  <div className="seg">
                    {QS.map(([v, l]) => (
                      <label key={v} className={"seg-opt" + (prof.q === v ? " on" : "")}>
                        <input type="radio" name="kotid" value={v} checked={prof.q === v} onChange={() => setProf({ ...prof, q: v })} />{l}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <p className="small prof-note">Kötiden gäller Helsingborgshems kö. Hos de privata värdarna räknas tiden från den dag du registrerar dig hos dem. <a href="/guider/inkomstkrav/">Så räknar värdarna inkomst</a></p>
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
        <p className="small sample">Annonserna kommer från {VARDAR.map((v) => v.namn).join(", ").replace(/, ([^,]*)$/, " och $1")}, och deras sidor lästes senast {tid(KOLLAD)}. Kraven är de värdarna själva har publicerat, och bedömningen är en vägledning: värden avgör. <a href="/om/">Så hämtar vi annonserna</a></p>
      </div>
    </section>
  );
}

/* ---------- en annons i detalj ---------- */
const qShort = (q) => (q === 0 ? "Ingen" : q === 5 ? "5 år+" : q + " år");
const ago = (d) => (d === 0 ? "i dag" : d === 1 ? "i går" : d + " dagar sedan");
const urvalText = (h) => (h.kind === "snabb" ? "Snabbspår, hyrs ut utan köpoäng" : VARD[h.vard].urvalText);
const kravText = (h) => (h.net ? `${kr(h.need)} efter skatt` : `${h.cirka ? "ca " : ""}${kr(h.need)} före skatt`);

// Vad bedömningen betyder, med värdens egna regler som grund.
function verdict(h, p) {
  const v = VARD[h.vard];
  if (h.s === "nej") {
    return h.net
      ? { t: "Inkomsten räcker inte", p: `${v.namn} kräver ${kr(h.need)} i månaden efter skatt för den här hyran. En lön på ${kr(p.inc)} ger ungefär ${kr(h.have)}. Bidrag räknas också, så har du sådana kan det räcka ändå.` }
      : { t: "Inkomsten räcker inte", p: `${v.namn} vill se ${h.cirka ? "ungefär " : ""}${kr(h.need)} i månaden före skatt för den här hyran, och du har ${kr(p.inc)}.` };
  }
  if (h.s === "forst") return { t: "Du kvalar in, utan kötid", p: "Lägenheten ligger i Helsingborgshems Snabbspår och hyrs ut löpande utan hänsyn till köpoäng. Här lönar det sig att vara snabb." };
  if (h.s === "ko") return { t: "Du saknar kötid", p: "Lägenheten går till den som har flest köpoäng hos Helsingborgshem och klarar kraven, och du har inga än. Registrera dig redan nu, så börjar tiden räknas." };
  if (h.vard === "helsingborgshem") return { t: "Du kvalar in", p: `Du klarar inkomstkravet och står i kön. Lägenheten går till den som har flest köpoäng bland dem som anmäler sig${h.sista ? ", senast " + datum(h.sista) : ""}.` };
  if (h.kind === "ko") return { t: "Du kvalar in", p: `Du klarar inkomstkravet${v.forbehall ? ", men " + v.namn + " " + v.forbehall.toLowerCase() + " också" : ""}. De erbjuder visning till dem som har flest ${v.ko}, så registrera dig hos dem om du inte redan har gjort det.` };
  if (h.kind === "reg") return { t: "Du kvalar in", p: `Du klarar inkomstkravet. ${v.namn} går i första hand efter registreringsdatum, så registrera dig hos dem om du inte redan har gjort det.` };
  return { t: "Du kvalar in", p: `Du klarar inkomstkravet. ${v.namn} väljer bland dem som gör det, så anmäl intresse i god tid.` };
}

function ChanceBox({ h, prof, onEdit }) {
  const v = VARD[h.vard];
  const t = verdict(h, prof);
  const egenKo = h.vard === "helsingborgshem" && h.kind !== "snabb";
  const rows = [
    { l: "Inkomst", req: kravText(h), you: h.net ? "ca " + kr(h.have) : kr(prof.inc), ok: h.have >= h.need },
    { l: "Urval", req: urvalText(h), you: egenKo ? qShort(prof.q) : null, ok: prof.q > 0 },
    { l: "Övrigt", req: v.ovrigt },
  ];
  return (
    <section className={"chance is-" + h.s} aria-labelledby="lv-ch">
      <div className="chance-head"><span className="chance-ic" aria-hidden="true">{React.createElement(ICON[h.s] || XIcon, { size: 17, sw: 2.6 })}</span><h3 id="lv-ch">{t.t}</h3></div>
      <p className="chance-p">{t.p}</p>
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
      <p className="chance-foot">Räknat på {kr(prof.inc)} i månaden före skatt och {qText(prof.q)} kötid hos Helsingborgshem.{" "}
        <button type="button" className="linkbtn" onClick={onEdit}>Ändra</button>{" · "}
        <a href={`/hyresvardar/${v.id}/`}>Alla krav hos {v.namn}</a>
      </p>
    </section>
  );
}

function Plats({ h }) {
  const f = useFoto(h);
  return (
    <figure className="gal gal-map">
      {f.visa
        ? <img ref={f.ref} src={fotoUrl(h, ...FOTO.stor)} width={FOTO.stor[0]} height={FOTO.stor[1]} alt={fotoAlt(h)} decoding="async" draggable="false" onError={f.onError} />
        : <img src={`/karta/${h.id}.svg`} width="640" height="427" alt={h.alt} decoding="async" draggable="false" />}
      <figcaption>{f.visa ? `Bild från ${h.host}. Fler bilder finns i värdens annons.` : `Teckningen visar läget. Bilder på lägenheten finns hos ${h.host}.`}</figcaption>
    </figure>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';

function ListingView({ h, prof, saved, onSave, onClose, onEdit }) {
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
  const url = SAJT + "/#annons-" + h.id;
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: `${h.title}, ${h.area} – ${NAMN}`, url }); return; }
      await navigator.clipboard.writeText(url);
      setNote("Länken är kopierad.");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      setNote("Kopiera länken: " + url);
    }
  };
  const facts = [
    ["Hyra", kr(h.rent) + " /mån"],
    ["Storlek", `${h.rooms} rum, ${h.m2} m²`],
    h.van && ["Våning", h.van],
    ["Inflytt", h.move === "omgående" ? "Omgående" : h.move],
    h.sista && ["Sista dag", datum(h.sista)],
    h.byggar && ["Byggår", h.byggar],
    ["Område", h.area],
    ["Hyresvärd", h.host],
    ["Urval", urvalText(h)],
  ].filter(Boolean);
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
        <Plats key={h.id} h={h} />
        <div className="lv-body">
          <div className="lv-badges">
            <Chip s={h.s} />
            {h.fresh <= 1 && <span className="lc-new lv-new">Ny</span>}
            <span className="lv-ago">Upplagd {ago(h.fresh)}</span>
          </div>
          <h2 id="lv-t" className="lv-t">{h.title}</h2>
          <p className="lv-meta">{h.area} · {h.rooms} rum · {h.m2} m²{h.floor ? " · " + h.floor : ""}</p>
          <ChanceBox h={h} prof={prof} onEdit={onEdit} />
          {h.feat.length > 0 && (
            <>
              <h3 className="lv-h">Det här finns</h3>
              <ul className="lv-feat" aria-label="Det här finns">
                {h.feat.map((f) => <li key={f}><Check size={15} sw={2.4} />{f}</li>)}
              </ul>
            </>
          )}
          <h3 className="lv-h">Fakta</h3>
          <dl className="lv-facts">
            {facts.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
          </dl>
          {h.foto && (
            <>
              <h3 className="lv-h">Läget</h3>
              <figure className="lv-plats"><Teckning h={h} /></figure>
            </>
          )}
          <div className="lv-more">
            <a className="btn btn-line btn-s" href={`/hyresvardar/${h.vard}/`}>Så hyr {h.host} ut</a>
          </div>
          <p className="small lv-sample">Fakta{h.foto ? " och bild" : ""} från {h.host}s annons, senast läst {tid(KOLLAD)}. {h.foto ? "Fler bilder" : "Bilder"}, planlösning och hela beskrivningen finns hos värden, och det är värdens annons som gäller.</p>
        </div>
        <div className="lv-cta">
          <p className="lv-note" role="status" aria-live="polite">{note}</p>
          <div className="lv-cta-p"><span><b>{kr(h.rent)}</b> /mån</span><span>Inflytt {h.move}</span></div>
          <a className="btn btn-ink" href={h.url} target="_blank" rel="noopener noreferrer">Sök hos {h.host}<ArrowUR size={18} /></a>
        </div>
      </motion.div>
    </div>
  );
}

function How() {
  const items = [
    { ic: <Layers size={22} />, h: "Värdarnas egna annonser", p: `Vi läser lediga lägenheter direkt från värdarnas sidor varje dag. Just nu ${VARDAR.map((v) => v.namn).join(", ").replace(/, ([^,]*)$/, " och $1")}.` },
    { ic: <Check size={22} />, h: "Din chans på varje annons", p: "Du kvalar in, utan kö, kräver kötid eller utom räckhåll. Bedömningen bygger på värdens egna krav, så du slipper söka i blindo." },
    { ic: <Bell size={22} />, h: "Bevakning när det gäller dig", p: "Öppnar snart: ett mejl när något passar dig, och en påminnelse innan en kö ska förnyas." },
  ];
  return (
    <section className="band band-tint" id="sa-funkar-det" aria-labelledby="h-how">
      <div className="wrap">
        <Reveal className="sec-head">
          <h2 id="h-how">Så funkar Lediq</h2>
          <p className="lead">Sedan Blockets bostadsdel stängde i november 2025 ligger hyresrätterna i Helsingborg utspridda på elva bostadsköer, portaler och värdarnas egna sajter. Vi samlar dem, en värd i taget.</p>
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
  { t: "nu", p: `Ny trea på Ringstorp, ${kr(9081)}. Snabbspår, ingen kötid krävs.` },
  { t: "i går", p: "Två nya lägenheter i dina områden som du kvalar in på." },
  { t: "i söndags", p: "Påminnelse: förnya din registrering hos Helsingborgshem inom 10 dagar." },
];

function Watch({ watchRef }) {
  return (
    <section className="band" id="bevakning" aria-labelledby="h-bev" ref={watchRef}>
      <div className="wrap split">
        <Reveal className="copy">
          <h2 id="h-bev">Vi säger till när det finns något du kan få</h2>
          <p className="lead">Säg vad du söker en gång, så hör vi bara av oss om lägenheter som passar dig och som du faktiskt kvalar in på. Det blir gratis.</p>
          <div className="card watch-card soon" id="anmal">
            <p className="soon-t"><Bell size={18} /><b>Bevakningen öppnar snart</b></p>
            <p className="small">Vi bygger den nu. Tills dess läser vi värdarnas sidor två gånger om dagen, så listan är alltid färsk.</p>
            <a className="btn btn-ink" href="#lediga">Se lediga lägenheter</a>
          </div>
        </Reveal>
        <Reveal className="lock" delay={0.1} role="img" aria-label="Så kan notiserna från Lediq se ut på låsskärmen">
          <div className="lock-date">tisdag 1 december</div>
          <div className="lock-time">07:42</div>
          {NOTES.map((x, i) => (
            <motion.div className="note" key={x.t} initial={{ opacity: 0, y: -22, scale: 0.96 }} whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.6 }} transition={{ delay: 0.35 + i * 0.5, type: "spring", stiffness: 260, damping: 22 }}>
              <AppIcon size={36} />
              <div><div className="toast-h"><b>Lediq</b><span>{x.t}</span></div><p>{x.p}</p></div>
            </motion.div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function Landlords({ h }) {
  return (
    <section className="band band-tint" id="vardar" aria-labelledby="h-vard">
      <div className="wrap split split-rev">
        {h && (
          <Reveal className="listing" role="img" aria-label="Så visas en annons hos Lediq: bilden, värdens krav och en länk till värdens egen annons">
            <div className="ph ph-xl"><Photo h={h} size="stor" /></div>
            <div><Chip s={h.s} /><h3>{h.title}</h3><p className="meta">{h.area} · {h.rooms} rum · {h.m2} m² · Inflytt {h.move}</p></div>
            <dl className="reqs">
              <div><dt>Hyra</dt><dd>{kr(h.rent)}</dd></div>
              <div><dt>Inkomstkrav</dt><dd>{kravText(h)}</dd></div>
              <div><dt>Urval</dt><dd>{h.kind === "snabb" ? "Utan kö" : VARD[h.vard].ko ? "Flest " + VARD[h.vard].ko : "Värden väljer"}</dd></div>
              <div><dt>Hyresvärd</dt><dd>{h.host}</dd></div>
            </dl>
            <span className="btn btn-ink listing-btn">Sök hos {h.host} <ArrowUR size={18} /></span>
            <p className="small">Så visas en annons hos oss. Knappen går till värdens egen annons.</p>
          </Reveal>
        )}
        <Reveal className="copy" delay={0.1}>
          <h2 id="h-vard">Hyr du ut? Rätt sökande hittar dig.</h2>
          <p className="lead">Lediq visar dina lediga lägenheter med dina krav och skickar den som söker vidare till din egen annons. Du behåller ditt system och dina regler.</p>
          <ul className="ticks">
            <li><span className="ic"><Filter size={20} /></span><div><b>Färre ansökningar som inte håller</b><span>Den som söker ser kraven innan den klickar vidare.</span></div></li>
            <li><span className="ic"><Plug size={20} /></span><div><b>Inget nytt system</b><span>Vi läser det du redan publicerar och länkar tillbaka till dig.</span></div></li>
            <li><span className="ic"><Gift size={20} /></span><div><b>Gratis, och du bestämmer</b><span>Vill du vara med, ändra något eller tas bort? Hör av dig, så ordnar vi det.</span></div></li>
          </ul>
          <a className="btn btn-ink cta-vard" href="/om/#for-hyresvardar">Så fungerar det för värdar <Arrow size={18} /></a>
        </Reveal>
      </div>
    </section>
  );
}

const QA = [
  ["Kostar det något?", "Nej. Det är gratis att leta, och vi tar inte betalt för att skicka dig vidare till värden."],
  ["Söker jag lägenheten via er?", "Nej, du söker alltid hos värden. Vi visar annonsen och vad som krävs, och länkar dig rätt."],
  ["Var kommer annonserna ifrån?", "Från värdarnas egna sidor, som vi läser varje dag. Vi visar fakta och länkar till värdens annons, där bilderna och hela beskrivningen finns."],
  ["Hur vet ni om jag kvalar in?", "Du fyller själv i inkomst och kötid, och vi jämför med de krav värden har publicerat. Det är en vägledning. Värden gör alltid sin egen bedömning, till exempel med en kreditupplysning."],
  ["Vilka värdar är med?", `Just nu ${VARDAR.map((v) => v.namn).join(", ").replace(/, ([^,]*)$/, " och $1")}. Målet är alla i Helsingborg, även värden med tio lägenheter, och vi fyller på efter hand.`],
  ["Var kommer bilderna ifrån?", "Från värdarnas egna annonser, med deras tillstånd. Vi visar annonsens första bild, och resten finns hos värden. Saknas en bild ritar vi kvarteret i stället, så att du ser var lägenheten ligger."],
  ["När kommer bevakningen?", "Vi bygger den nu. Då får du ett mejl när något som passar dig blir ledigt. Tills dess läser vi värdarnas sidor två gånger om dagen, så listan är färsk."],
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

export default function App() {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [still, setStill] = useState(false);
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
  // Sidan byggs en dag och visas en annan. Datum räknas därför om hos besökaren, så att utgångna annonser faller bort.
  const [dag, setDag] = useState(BYGGD);
  useEffect(() => { setDag(idagISO()); }, []);
  const homes = useMemo(() => aktuella(dag), [dag]);
  const ranked = useMemo(() => rank(homes, prof.inc, prof.q), [homes, prof]);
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
      const m = window.location.hash.match(/^#annons-([a-z0-9-]+)$/);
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
  const lh = useMemo(() => ranked.find((x) => x.id === openId) || null, [openId, ranked]);
  const exempel = useMemo(() => ranked.find((x) => x.kind === "snabb" && x.s === "forst") || ranked[0], [ranked]);
  const on = mounted && !reduce && !still;
  return (
    <MotionConfig reducedMotion="user">
      <MotionOn.Provider value={on}>
        <div className="shell" inert={lh ? true : undefined}>
        <Header />
        <main>
          <Hero homes={ranked} filters={filters} prof={prof} onSearch={onSearch} still={still} setStill={setStill} onOpen={openListing} />
          <Listings homes={homes} filters={filters} setFilters={setFilters} prof={prof} setProf={setProf} saved={saved} toggleSave={toggleSave}
            open={profOpen} setOpen={setProfOpen} onOpen={openListing} />
          <How />
          <Watch watchRef={watchRef} />
          <Landlords h={exempel} />
          <Faq />
        </main>
        <Footer />
        <AnimatePresence>
          {past && !watchIn && (
            <motion.div className="dock" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}>
              <span className="acc-dot">{homes.length} lediga i Helsingborg i dag</span>
              <a className="btn btn-ink btn-s" href="#top">Kolla din chans</a>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
        <AnimatePresence>
          {lh && (
            <ListingView key="lv" h={lh} prof={prof} saved={saved.has(lh.id)} onSave={() => toggleSave(lh.id)}
              onClose={closeListing} onEdit={editProfile} />
          )}
        </AnimatePresence>
      </MotionOn.Provider>
    </MotionConfig>
  );
}
