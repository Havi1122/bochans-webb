import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, MotionConfig, LayoutGroup, useInView, useReducedMotion } from "framer-motion";

const kr = (n) => n.toLocaleString("sv-SE") + " kr";
const EASE = [0.22, 1, 0.36, 1];
const MotionOn = createContext(false);
const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

// Exempelannonser. Påhittade, med rimliga hyror för Helsingborg.
const HOMES = [
  { id: "soder", title: "Ljus tvåa med balkong", area: "Söder", rooms: 2, m2: 58, rent: 7450, mult: 3, kind: "urval", move: "1 feb", v: 0, host: "Privat hyresvärd", fresh: 0 },
  { id: "tagaborg", title: "Etta med kakelugn", area: "Tågaborg", rooms: 1, m2: 38, rent: 5900, mult: 3, kind: "forst", move: "1 jan", v: 1, host: "Liten hyresvärd", fresh: 1 },
  { id: "dalhem", title: "Trea med egen uteplats", area: "Dalhem", rooms: 3, m2: 69, rent: 7950, mult: 3, kind: "urval", move: "1 mars", v: 2, flip: true, host: "Fastighetsbolag", fresh: 0 },
  { id: "planteringen", title: "Tvåa med inglasad balkong", area: "Planteringen", rooms: 2, m2: 61, rent: 6950, mult: 2.5, kind: "ko", years: 1, move: "1 feb", v: 3, host: "Kommunalt bostadsbolag", fresh: 3 },
  { id: "ramlosa", title: "Tvåa i lugnt område", area: "Ramlösa", rooms: 2, m2: 57, rent: 7100, mult: 3, kind: "forst", move: "15 jan", v: 4, flip: true, host: "Privat hyresvärd", fresh: 0 },
  { id: "norr", title: "Etta nära Norra hamnen", area: "Norr", rooms: 1, m2: 36, rent: 5650, mult: 3, kind: "ko", years: 1, move: "1 feb", v: 5, host: "Kommunalt bostadsbolag", fresh: 1 },
  { id: "centrum", title: "Etta mitt i stan", area: "Centrum", rooms: 1, m2: 34, rent: 6400, mult: 3, kind: "ko", years: 5, move: "1 april", v: 5, flip: true, host: "Fastighetsbolag", fresh: 5 },
  { id: "eneborg", title: "Etta med alkov", area: "Eneborg", rooms: 1, m2: 33, rent: 5200, mult: 3, kind: "forst", move: "1 jan", v: 4, flip: true, host: "Fastighetsbolag", fresh: 2 },
  { id: "fredriksdal", title: "Trea med två balkonger", area: "Fredriksdal", rooms: 3, m2: 74, rent: 9800, mult: 3, kind: "ko", years: 3, move: "1 mars", v: 2, host: "Kommunalt bostadsbolag", fresh: 4 },
  { id: "olympia", title: "Tvåa nära Olympia", area: "Olympia", rooms: 2, m2: 55, rent: 8200, mult: 3, kind: "forst", move: "15 jan", v: 4, host: "Fastighetsbolag", fresh: 6 },
  { id: "raa", title: "Tvåa nära havet", area: "Råå", rooms: 2, m2: 63, rent: 8600, mult: 3, kind: "urval", move: "1 april", v: 0, flip: true, host: "Liten hyresvärd", fresh: 3 },
  { id: "stattena", title: "Fyra för familjen", area: "Stattena", rooms: 4, m2: 92, rent: 11900, mult: 3, kind: "ko", years: 3, move: "1 maj", v: 3, flip: true, host: "Kommunalt bostadsbolag", fresh: 7 },
];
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

function Mark({ size = 36, dark }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="mark">
      <rect width="100" height="100" rx="26" fill={dark ? "#fff" : "#121212"} />
      <g fill="none" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21.25 77V47L50 24l28.75 23" stroke={dark ? "#121212" : "#fff"} />
        <circle cx="32.25" cy="66" r="11" stroke={dark ? "#121212" : "#fff"} />
        <circle cx="67.75" cy="66" r="11" stroke={dark ? "#E3A63E" : "#F2C46B"} />
      </g>
    </svg>
  );
}

/* ---------- rumsbilder i naturliga toner, som foton i en annons ---------- */
const INK = "#2A2622";
const RP = [
  { wall: "#F3EFE9", floor: "#D9BF9B", line: "#C7A983", mid: "#7F9D97", deep: "#5E7C76", rug: "#E6DCCD", art: "#E4D9C8" },
  { wall: "#EEF0EC", floor: "#D3B994", line: "#C2A47E", mid: "#B7A89A", deep: "#8E7F72", rug: "#E3DBCF", art: "#D9CFC1" },
  { wall: "#F2ECE4", floor: "#CFB28C", line: "#BC9C74", mid: "#A8907A", deep: "#7E6A57", rug: "#E6DCCD", art: "#E4D9C8" },
  { wall: "#ECE7E0", floor: "#D6BB96", line: "#C4A57E", mid: "#9E8B78", deep: "#6F5F50", rug: "#E1D6C6", art: "#E4D9C8" },
  { wall: "#F5F2ED", floor: "#CDB38F", line: "#BCA07A", mid: "#7F9D97", deep: "#5E7C76", rug: "#E6DCCD", art: "#E4D9C8" },
  { wall: "#EDEFF0", floor: "#D4BA95", line: "#C3A57F", mid: "#7F9D97", deep: "#5E7C76", rug: "#E3DBCF", art: "#D9CFC1" },
];
const LEAF1 = "#6E8B63", LEAF2 = "#93AB84", POT = "#C4805F", TERRA = "#C99A7A";

function Win({ x, y, w, h }) {
  const gx = x + 4, gy = y + 4, gw = w - 8, gh = h - 8;
  return (
    <g>
      <path d={`M${x - 2} 84H${x + w + 2}L${x + w + 22} 120H${x + 10}z`} fill="#fff" opacity=".45" />
      <rect x={x} y={y} width={w} height={h} rx="3" fill="#fff" />
      <rect x={gx} y={gy} width={gw} height={gh} rx="1.5" fill="#DCE7EC" />
      <rect x={gx} y={gy + gh * 0.5} width={gw} height={gh * 0.5} fill="#BFD1D8" />
      <path d={`M${gx} ${gy + gh * 0.72}h${gw * 0.18}v${-gh * 0.14}h${gw * 0.16}v${gh * 0.08}h${gw * 0.2}v${-gh * 0.2}h${gw * 0.12}v${gh * 0.16}h${gw * 0.34}V${gy + gh}H${gx}z`} fill="#C9A98C" />
      <path d={`M${x + w / 2} ${gy}V${gy + gh}M${gx} ${gy + gh * 0.42}H${gx + gw}`} stroke="#fff" strokeWidth="2.5" />
    </g>
  );
}
const Art = ({ x, y, w, h, kind, c }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="2" fill="#fff" />
    <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx="1" fill={c.art} />
    {kind === 0
      ? <path d={`M${x + 3} ${y + h - 3}l${(w - 6) * 0.35} ${-(h - 6) * 0.5} ${(w - 6) * 0.2} ${(h - 6) * 0.22} ${(w - 6) * 0.2} ${-(h - 6) * 0.36} ${(w - 6) * 0.25} ${(h - 6) * 0.64}z`} fill={c.mid} />
      : <circle cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) / 4} fill={TERRA} />}
  </g>
);
const Sofa = ({ x, y, w = 60, c }) => (
  <g>
    <rect x={x} y={y - 30} width={w} height="20" rx="7" fill={c.mid} />
    <rect x={x - 3} y={y - 16} width={w + 6} height="13" rx="5" fill={c.mid} />
    <rect x={x - 7} y={y - 22} width="11" height="19" rx="5" fill={c.deep} />
    <rect x={x + w - 4} y={y - 22} width="11" height="19" rx="5" fill={c.deep} />
    <rect x={x + 7} y={y - 26} width="17" height="11" rx="4" fill="#F1E8DA" />
    <rect x={x + w - 26} y={y - 25} width="15" height="10" rx="4" fill={TERRA} />
    <path d={`M${x + 2} ${y - 3}v4M${x + w - 2} ${y - 3}v4`} stroke={INK} strokeWidth="2" strokeLinecap="round" />
  </g>
);
const Lamp = ({ x, y }) => (
  <g>
    <path d={`M${x} ${y}V${y - 44}`} stroke={INK} strokeWidth="1.8" />
    <path d={`M${x - 10} ${y - 44}h20l-5-13h-10z`} fill="#F7F1E6" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
    <ellipse cx={x} cy={y} rx="7" ry="2" fill={INK} />
  </g>
);
const Plant = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0-12C-2-22-10-26-15-24c5 2 10 6 15 12z" fill={LEAF1} />
    <path d="M0-12C2-24 10-28 16-26c-6 3-11 8-16 14z" fill={LEAF2} />
    <path d="M0-12c-1-12 2-21 7-26 0 8-3 17-7 26z" fill={LEAF1} />
    <path d="M-7 0h14l-2-12H-5z" fill={POT} />
  </g>
);
const Bed = ({ x, y, w = 80, c }) => (
  <g>
    <rect x={x} y={y - 38} width="7" height="38" rx="3" fill={c.deep} />
    <rect x={x + 4} y={y - 14} width={w - 4} height="10" rx="3" fill={c.mid} />
    <rect x={x + 6} y={y - 23} width={w - 8} height="11" rx="4" fill="#FBF8F3" />
    <rect x={x + 30} y={y - 24} width={w - 32} height="13" rx="4" fill="#E8DFD2" />
    <rect x={x + w - 26} y={y - 24} width="22" height="13" rx="3" fill={TERRA} />
    <rect x={x + 10} y={y - 30} width="17" height="8" rx="3.5" fill="#fff" stroke="#E3D9CB" strokeWidth="1.2" />
    <path d={`M${x + 6} ${y - 4}v4M${x + w - 3} ${y - 4}v4`} stroke={INK} strokeWidth="2" strokeLinecap="round" />
  </g>
);
const Chair = ({ x, y, flip, c }) => (
  <g>
    <rect x={flip ? x + 5 : x - 8.5} y={y - 32} width="3.5" height="20" rx="1.5" fill={c.deep} />
    <rect x={x - 8} y={y - 16} width="16" height="4" rx="2" fill={c.mid} />
    <path d={`M${x - 6} ${y - 12}V${y}M${x + 6} ${y - 12}V${y}`} stroke={c.deep} strokeWidth="1.8" strokeLinecap="round" />
  </g>
);
const Armchair = ({ x, y }) => (
  <g>
    <rect x={x - 15} y={y - 36} width="30" height="26" rx="9" fill={TERRA} />
    <rect x={x - 18} y={y - 18} width="36" height="12" rx="5" fill={TERRA} />
    <rect x={x - 21} y={y - 24} width="9" height="18" rx="4.5" fill="#B07F61" />
    <rect x={x + 12} y={y - 24} width="9" height="18" rx="4.5" fill="#B07F61" />
    <path d={`M${x - 14} ${y - 6}v6M${x + 14} ${y - 6}v6`} stroke={INK} strokeWidth="2" strokeLinecap="round" />
  </g>
);
const BOOKS = [[0, 14, INK], [5, 11, POT], [9, 13, "#F1E8DA"], [14, 9, "#7F9D97"], [19, 12, "#B7A89A"]];
const Shelf = ({ x, y, w, h, c }) => {
  const rh = (h - 6) / 3;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill={c.mid} />
      {[0, 1, 2].map((r) => {
        const by = y + 3 + rh * (r + 1);
        return (
          <g key={r}>
            {BOOKS.map(([dx, bh, col], i) => <rect key={i} x={x + 5 + dx + r * 4} y={by - bh} width="4" height={bh} rx="0.8" fill={col} />)}
            <rect x={x + 2} y={by} width={w - 4} height="2.5" fill={c.deep} />
          </g>
        );
      })}
    </g>
  );
};

const ROOMS = [
  (c) => (
    <>
      <Art x={22} y={22} w={36} h={26} kind={0} c={c} />
      <Win x={98} y={16} w={46} h={52} />
      <ellipse cx="50" cy="103" rx="44" ry="8" fill={c.rug} />
      <Sofa x={20} y={88} w={58} c={c} />
      <Lamp x={89} y={88} />
      <Plant x={150} y={88} />
    </>
  ),
  (c) => (
    <>
      <Win x={14} y={14} w={42} h={56} />
      <Art x={98} y={22} w={24} h={30} kind={1} c={c} />
      <rect x="60" y="72" width="13" height="16" rx="2" fill={c.deep} />
      <path d="M66.5 72v-9" stroke={INK} strokeWidth="1.5" />
      <circle cx="66.5" cy="60" r="5" fill="#F7F1E6" stroke={INK} strokeWidth="1.2" />
      <Bed x={76} y={94} w={78} c={c} />
    </>
  ),
  (c) => (
    <>
      <Win x={58} y={12} w={50} h={52} />
      <path d="M30 0v24" stroke={INK} strokeWidth="1.5" />
      <path d="M21 33h18l-4-9H25z" fill="#F7F1E6" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="118" y="40" width="34" height="3" rx="1.5" fill={c.deep} />
      <rect x="124" y="30" width="6" height="10" rx="2" fill={POT} />
      <rect x="134" y="33" width="9" height="7" rx="2" fill="#7F9D97" />
      <rect x="42" y="68" width="78" height="4" rx="2" fill={c.deep} />
      <path d="M48 72v18M114 72v18" stroke={c.deep} strokeWidth="2.5" strokeLinecap="round" />
      <Plant x={81} y={68} s={0.6} />
      <Chair x={30} y={92} c={c} />
      <Chair x={132} y={92} flip c={c} />
    </>
  ),
  (c) => (
    <>
      <Shelf x={12} y={20} w={44} h={66} c={c} />
      <Win x={104} y={18} w={42} h={50} />
      <ellipse cx="84" cy="104" rx="34" ry="7" fill={c.rug} />
      <Armchair x={82} y={92} />
      <Plant x={150} y={90} s={0.95} />
    </>
  ),
  (c) => (
    <>
      <rect x="8" y="12" width="66" height="26" rx="2" fill="#fff" />
      <path d="M41 12v26M36 30h-3M46 30h3" stroke="#E3DACD" strokeWidth="1.6" />
      <Win x={86} y={12} w={46} h={40} />
      <rect x="6" y="60" width="148" height="26" fill="#fff" />
      <path d="M43 60v26M80 60v26M117 60v26" stroke="#E3DACD" strokeWidth="1.6" />
      <rect x="4" y="56" width="152" height="5" rx="1.5" fill={INK} />
      <path d="M20 56c0-8 3-11 8-11s8 3 8 11z" fill={c.mid} />
      <path d="M28 45v-3M34 48l4-3" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M56 56a8 5 0 0 0 16 0z" fill={POT} />
      <Plant x={142} y={56} s={0.7} />
    </>
  ),
  (c) => (
    <>
      <Win x={14} y={14} w={44} h={58} />
      <Art x={112} y={20} w={32} h={24} kind={0} c={c} />
      <rect x="70" y="64" width="82" height="4" rx="2" fill={c.deep} />
      <path d="M76 68v20M146 68v20" stroke={c.deep} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="94" y="46" width="30" height="18" rx="2" fill="#3A3A3A" />
      <rect x="97" y="49" width="24" height="12" rx="1" fill="#9DB1BC" />
      <rect x="132" y="56" width="7" height="8" rx="1.5" fill="#fff" stroke={INK} strokeWidth="1.2" />
      <Chair x={104} y={94} c={c} />
      <Plant x={64} y={88} s={1.1} />
    </>
  ),
];

function Room({ v = 0, flip }) {
  const c = RP[v % RP.length];
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g transform={flip ? "translate(160 0) scale(-1 1)" : undefined}>
        <rect width="160" height="120" fill={c.wall} />
        <rect y="84" width="160" height="36" fill={c.floor} />
        <path d="M0 96h160M0 109h160" stroke={c.line} strokeWidth="1.2" opacity=".7" />
        <rect y="81.5" width="160" height="2.5" fill="#fff" />
        {ROOMS[v % ROOMS.length](c)}
      </g>
    </svg>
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

/* ---------- Helsingborg i naturliga färger, med sundet bakom ---------- */
const SK = {
  sea: "#C9D9E0", coast: "#B7C8CF", far: "#CBD7DC", midWin: "#9FB2BA",
  mid: ["#C9A27E", "#D9C6A6", "#B98D72", "#CFB89B"], midShade: "rgba(60,40,20,.12)", midRoof: "#A86E54",
  face: ["#F5F0E7", "#EFE5D4", "#F7F3EC"], faceShade: "rgba(60,40,20,.07)", roofL: "#C9876A", roofD: "#A96A50", cap: "#D8CFC1",
  win: "#9FB2BA", lit: "#F2C46B", door: "#8C735E", tree: "#7E9A6E", treeL: "#9BB38B", trunk: "#7A6553", ground: "#D6CEC2",
};
const G = 346;
const HZ = 200;
const FAR = [[0, 250, 150], [300, 230, 150], [600, 250, 200], [880, 220, 180], [1080, 250, 170], [1250, 210, 190]];
const MID = [[0, 160, 175, 0], [176, 140, 205, 1], [330, 150, 160, 0], [600, 170, 190, 1], [786, 130, 228, 0], [930, 170, 170, 1], [1116, 150, 200, 0], [1280, 160, 180, 1]];
const NEAR = [[24, 190, 118, 0], [230, 150, 150, 1], [396, 210, 104, 0], [622, 170, 140, 1], [808, 200, 122, 0], [1024, 160, 158, 1], [1200, 230, 112, 0]];
const LIT = new Set(["0-1-3", "3-2-1", "6-0-4"]);
const TREES = [[220, 22], [612, 18], [1012, 24], [1188, 18]];
const CLOUDS = [[260, 62, 1.2, 84, -10], [760, 36, 0.9, 100, -45], [1190, 80, 1.05, 72, -25]];

const Cloud = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity=".95">
    <ellipse cx="0" cy="0" rx="34" ry="11" />
    <circle cx="-12" cy="-6" r="12" />
    <circle cx="8" cy="-11" r="15" />
    <circle cx="24" cy="-3" r="10" />
  </g>
);
// Helsingør och Kronborg på andra sidan sundet
const Coast = () => (
  <g fill={SK.coast}>
    <path d={`M600 ${HZ}C680 ${HZ - 7} 900 ${HZ - 8} 1010 ${HZ}z`} />
    <rect x="788" y={HZ - 13} width="52" height="9" />
    <rect x="790" y={HZ - 21} width="5" height="9" /><path d={`M789 ${HZ - 21}h7l-3.5-7z`} />
    <rect x="833" y={HZ - 22} width="5" height="10" /><path d={`M832 ${HZ - 22}h7l-3.5-8z`} />
    <rect x="811" y={HZ - 27} width="6" height="15" /><path d={`M810 ${HZ - 27}h8l-4-12z`} />
  </g>
);
// Färjan går fram och tillbaka, precis som de dubbeländade HH-färjorna
const Ferry = () => (
  <g>
    <path d="M-34 0h68l-6 7h-56z" fill="#4F6670" />
    <rect x="-24" y="-7" width="48" height="7" rx="1" fill="#fff" />
    <rect x="-14" y="-12" width="28" height="5" rx="1" fill="#fff" />
    <rect x="-3" y="-17" width="6" height="5" fill="#4F6670" />
    <path d="M-21-4h42" stroke="#C9D9E0" strokeWidth="1.5" strokeDasharray="3 3" />
  </g>
);
const Bike = () => (
  <g>
    <rect x="-17" y="-33" width="15" height="13" rx="1.5" fill="#D6B48A" />
    <path d="M-17-27h15" stroke="#B8946A" strokeWidth="1.5" />
    <g className="spin"><circle cx="0" cy="-10" r="9" fill="none" stroke={INK} strokeWidth="2.4" /><path d="M-9-10h18M0-19v18" stroke={INK} strokeWidth="1" /></g>
    <g className="spin"><circle cx="32" cy="-10" r="9" fill="none" stroke={INK} strokeWidth="2.4" /><path d="M23-10h18M32-19v18" stroke={INK} strokeWidth="1" /></g>
    <path d="M0-10h11l8-14h11M11-10l7-17M32-10l-4-19h6M-3-20h16M15-28h6" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18-30l5-12" stroke={POT} strokeWidth="7" strokeLinecap="round" />
    <path d="M23-40l8 10" stroke={POT} strokeWidth="3.5" strokeLinecap="round" />
    <path d="M18-29l6 9-4 8" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="25" cy="-48" r="5.5" fill={INK} />
  </g>
);

function Skyline({ className, ambient, lit, pulse }) {
  const mid = MID.map(([x, w, h, gb], i) => {
    const t = G - h;
    const cols = Math.floor((w - 24) / 22);
    const rows = Math.floor((h - 30) / 26);
    const sx = x + (w - (cols * 22 - 12)) / 2;
    const win = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        win.push(<rect key={r + "-" + c} x={sx + c * 22} y={t + 16 + r * 26} width="10" height="13" rx="1.5" fill={SK.midWin} />);
    return (
      <g key={i}>
        {gb ? <path d={`M${x - 4} ${t}L${x + w / 2} ${t - w * 0.3}L${x + w + 4} ${t}z`} fill={SK.midRoof} /> : null}
        <rect x={x} y={t} width={w} height={h} fill={SK.mid[i % SK.mid.length]} />
        <rect x={x + w - 12} y={t} width="12" height={h} fill={SK.midShade} />
        {win}
      </g>
    );
  });
  const pk = pulse ? pulse.split(":")[0] : null;
  const near = NEAR.map(([x, w, h, gb], b) => {
    const t = G - h;
    const cols = Math.floor((w - 28) / 30);
    const rows = Math.floor((h - 34) / 34);
    const sx = x + (w - (cols * 30 - 14)) / 2;
    const win = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const key = `${b}-${r}-${c}`;
        const wx = sx + c * 30, wy = t + 18 + r * 34;
        const on = LIT.has(key) || (lit && lit.has(key));
        win.push(<rect key={key} className="nw" x={wx} y={wy} width="16" height="20" rx="2" style={{ fill: on ? SK.lit : SK.win }} />);
        if (pk === key)
          win.push(<motion.circle key={"p" + pulse} cx={wx + 8} cy={wy + 10} fill="none" stroke={SK.lit} strokeWidth="3"
            initial={{ r: 8, opacity: 0.9 }} animate={{ r: 48, opacity: 0 }} transition={{ duration: 1.7, ease: "easeOut" }} />);
      }
    return (
      <g key={b}>
        {gb ? (
          <>
            <path d={`M${x - 6} ${t}L${x + w / 2} ${t - w * 0.32}L${x + w + 6} ${t}z`} fill={SK.roofL} />
            <path d={`M${x + w / 2} ${t - w * 0.32}L${x + w + 6} ${t}L${x + w / 2} ${t}z`} fill={SK.roofD} />
          </>
        ) : <rect x={x - 3} y={t - 6} width={w + 6} height="6" fill={SK.cap} />}
        <rect x={x} y={t} width={w} height={h} fill={SK.face[b % SK.face.length]} />
        <rect x={x + w - 14} y={t} width="14" height={h} fill={SK.faceShade} />
        {win}
        <rect x={x + w / 2 - 11} y={G - 30} width="22" height="30" rx="2" fill={SK.door} />
      </g>
    );
  });
  return (
    <svg className={className} viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {ambient && CLOUDS.map(([x, y, s, d, dl], i) => (
        <g key={i} className="cloud" style={{ animationDuration: d + "s", animationDelay: dl + "s" }}><Cloud x={x} y={y} s={s} /></g>
      ))}
      <rect x="0" y={HZ} width="1440" height="160" fill={SK.sea} />
      <Coast />
      {ambient && <g className="ferry"><g transform={`translate(140 ${HZ - 3})`}><Ferry /></g></g>}
      <g fill={SK.far}>
        {FAR.map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height={360 - y} />)}
        <rect x="150" y="176" width="46" height="184" />
        <path d="M146 178 173 62l27 116z" />
        <rect x="470" y="92" width="78" height="268" />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={470 + i * 17} y="76" width="10" height="20" />)}
      </g>
      {mid}
      {near}
      {TREES.map(([x, r], i) => (
        <g key={i}>
          <rect x={x - 3} y={G - 30} width="6" height="30" fill={SK.trunk} />
          <circle cx={x} cy={G - 30 - r * 0.6} r={r} fill={SK.tree} />
          <circle cx={x - r * 0.3} cy={G - 30 - r * 0.85} r={r * 0.5} fill={SK.treeL} />
        </g>
      ))}
      <rect x="0" y={G} width="1440" height="14" fill={SK.ground} />
      {ambient && <g className="bike"><g transform={`translate(-100 ${G + 6})`}><Bike /></g></g>}
    </svg>
  );
}

/* ---------- hero: sökruta först, som på bostadssajterna ---------- */
const FEED_IDS = ["soder", "ramlosa", "dalhem", "norr"];
const ARRIVE = ["1-0-1", "4-1-2", "2-1-4"];

function useFeed(active) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!active || k >= FEED_IDS.length - 1) return undefined;
    const t = setTimeout(() => setK((x) => x + 1), k === 0 ? 4200 : 4600);
    return () => clearTimeout(t);
  }, [active, k]);
  return k;
}

function SearchBar({ filters, onSearch }) {
  const [area, setArea] = useState(filters.area);
  const [rooms, setRooms] = useState(filters.rooms);
  const [max, setMax] = useState(filters.max);
  useEffect(() => { setArea(filters.area); setRooms(filters.rooms); setMax(filters.max); }, [filters.area, filters.rooms, filters.max]);
  return (
    <form className="search fade" role="search" aria-label="Sök lediga lägenheter"
      onSubmit={(e) => { e.preventDefault(); onSearch({ area: area.trim(), rooms, max }); }}>
      <label className="s-field s-area">
        <span className="s-lbl">Område</span>
        <span className="s-in"><Pin size={18} /><input type="text" value={area} placeholder="t.ex. Söder eller Råå" autoComplete="off"
          onChange={(e) => setArea(e.target.value)} /></span>
      </label>
      <label className="s-field">
        <span className="s-lbl">Antal rum</span>
        <select value={rooms} onChange={(e) => setRooms(e.target.value)}>
          <option value="">Alla</option>
          <option value="1">1 rum</option>
          <option value="2">2 rum</option>
          <option value="3">3 rum</option>
          <option value="4">4 rum eller fler</option>
        </select>
      </label>
      <label className="s-field">
        <span className="s-lbl">Max hyra</span>
        <select value={max} onChange={(e) => setMax(e.target.value)}>
          <option value="">Ingen gräns</option>
          {[6000, 7000, 8000, 9000, 10000, 12000].map((v) => <option key={v} value={v}>{kr(v)}</option>)}
        </select>
      </label>
      <motion.button whileTap={{ scale: 0.97 }} className="btn btn-ink s-btn" type="submit"><Search size={18} />Sök</motion.button>
    </form>
  );
}

function FloatCard({ k }) {
  const all = useMemo(() => rank(24000, 1), []);
  const h = all.find((x) => x.id === FEED_IDS[k]);
  return (
    <AnimatePresence mode="wait">
      <motion.div key={h.id} className="float" initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
        transition={{ delay: k === 0 ? 1.1 : 0.1, type: "spring", stiffness: 260, damping: 24 }}>
        <div className="ph float-ph"><Room v={h.v} flip={h.flip} /><span className="lc-new">Ny i dag</span></div>
        <div className="float-body">
          <Chip s={h.s} />
          <b className="float-t">{h.title}</b>
          <span className="float-m">{h.area} · {h.rooms} rum · {h.m2} m²</span>
          <span className="float-p"><b>{kr(h.rent)}</b> /mån</span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function Hero({ filters, onSearch, still, setStill }) {
  const on = useContext(MotionOn);
  const cardRef = useRef(null);
  const seen = useInView(cardRef, { amount: 0.3 });
  const k = useFeed(on && seen);
  const lit = useMemo(() => new Set(ARRIVE.slice(0, k)), [k]);
  return (
    <section className="hero" id="top" aria-labelledby="h1">
      <div className="hero-card" ref={cardRef}>
        <Skyline className="sky-svg" ambient lit={lit} pulse={k ? ARRIVE[k - 1] + ":" + k : null} />
        <div className="hero-copy">
          <h1 id="h1"><Words text="Lediga hyresrätter i Helsingborg" /></h1>
          <p className="hero-sub fade">Alla värdar på ett ställe, även de små. På varje annons ser du direkt om du kan få den.</p>
          <SearchBar filters={filters} onSearch={onSearch} />
        </div>
        <FloatCard k={k} />
        <button type="button" className="still-btn" onClick={() => setStill(!still)}>
          {still ? <Play size={18} /> : <Pause size={18} />}
          <span className="sr">{still ? "Starta rörelserna" : "Pausa rörelserna"}</span>
        </button>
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
const MIN = 12000, MAX = 50000;

function ListingCard({ h, saved, onSave }) {
  return (
    <article className={"lcard is-" + h.s} aria-labelledby={"t-" + h.id}>
      <div className="lc-img">
        <Room v={h.v} flip={h.flip} />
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
        <h3 id={"t-" + h.id}>{h.title}</h3>
        <p className="lc-meta">{h.area} · {h.rooms} rum · {h.m2} m²</p>
        <p className="lc-price"><b>{kr(h.rent)}</b> /mån · Inflytt {h.move}</p>
        <p className="lc-why">{h.why}</p>
        <p className="lc-host">{h.host}</p>
      </div>
    </article>
  );
}

function Listings({ filters, setFilters, prof, setProf }) {
  const [sort, setSort] = useState("chans");
  const [only, setOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [saved, setSaved] = useState(() => new Set());
  const list = useMemo(() => rank(prof.inc, prof.q, sort), [prof, sort]);
  const shown = list.filter((h) => match(h, filters) && (!only || canGet(h.s)));
  const can = shown.filter((h) => canGet(h.s)).length;
  const visible = all ? shown : shown.slice(0, 6);
  const pct = ((prof.inc - MIN) / (MAX - MIN)) * 100;
  const active = filters.area || filters.rooms || filters.max || only;
  const toggleSave = (id) => setSaved((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <section className="band" id="lediga" aria-labelledby="h-lediga">
      <div className="wrap">
        <div className="l-head">
          <h2 id="h-lediga">Lediga lägenheter just nu</h2>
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
          <label className="sort">
            <span>Sortera</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="chans">Bäst chans först</option>
              <option value="hyra">Lägst hyra</option>
              <option value="ny">Nyast</option>
            </select>
          </label>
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
                        onClick={() => setProf({ inc: p.inc, q: p.q })}>{p.l}</button>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <div className="ctrl-head">
                    <label htmlFor="inkomst">Inkomst per månad före skatt</label>
                    <output htmlFor="inkomst">{kr(prof.inc)}</output>
                  </div>
                  <input id="inkomst" className="range" type="range" min={MIN} max={MAX} step={500} value={prof.inc}
                    onChange={(e) => setProf({ ...prof, inc: +e.target.value })} style={{ "--p": pct + "%" }} />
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
                  <ListingCard h={h} saved={saved.has(h.id)} onSave={() => toggleSave(h.id)} />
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
        <p className="small sample">Exempel. Lägenheterna, bilderna och kraven är påhittade för att visa idén.</p>
      </div>
    </section>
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
        <a className="logo" href="#top"><Mark size={32} /><span className="logo-t">Bochans</span></a>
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
          <h2 id="h-bev">Bevaka lediga lägenheter</h2>
          <p className="lead">Säg vad du söker en gång. Vi hör av oss när något dyker upp som passar dig och som du faktiskt kan få. Det är gratis.</p>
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
              <Mark size={36} />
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
          <div className="ph ph-xl"><Room v={h.v} /></div>
          <div><Chip s="forst" /><h3>{h.title}</h3><p className="meta">{h.area} · {h.rooms} rum · {h.m2} m² · Inflytt {h.move}</p></div>
          <dl className="reqs">
            <div><dt>Hyra</dt><dd>{kr(h.rent)}</dd></div>
            <div><dt>Inkomstkrav</dt><dd>3 × hyran</dd></div>
            <div><dt>Kötid</dt><dd>Krävs inte</dd></div>
            <div><dt>Urval</dt><dd>Först till kvarn</dd></div>
          </dl>
          <span className="btn btn-ink listing-btn">Sök hos värden <ArrowUR size={18} /></span>
          <p className="small">Knappen leder till värdens egen ansökan.</p>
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
          <a className="logo" href="#top"><Mark size={32} dark /><span className="logo-t">Bochans</span></a>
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
        <span>Förhandsvisning. Lägenheter, bilder, krav och notiser på sidan är exempel, och formulären sparar inget än.</span>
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
  const [prof, setProf] = useState({ inc: 24000, q: 1 });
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
  const onSearch = (f) => {
    setFilters(f);
    const el = document.getElementById("lediga");
    if (el) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  const on = mounted && !reduce && !still;
  return (
    <MotionConfig reducedMotion="user">
      <MotionOn.Provider value={on}>
        <Header />
        <main>
          <Hero filters={filters} onSearch={onSearch} still={still} setStill={setStill} />
          <Listings filters={filters} setFilters={setFilters} prof={prof} setProf={setProf} />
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
      </MotionOn.Provider>
    </MotionConfig>
  );
}
