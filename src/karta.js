// Kartvyn: alla lediga lägenheter på en karta över Helsingborg, ritad i sajtens tusch ur OpenStreetMap-data.
// Byggs till site/karta.js och laddas först när någon väljer kartvyn (se Karta i src/App.jsx).
//
//   window.LediqKarta.mount(el, { acc, onOpen, kr }) -> { visa(lediga, fokus), destroy() }
//
// Underlaget ligger i /kartdata/ (scripts/kartrutor.mjs): en översikt för hela staden och rutor om en kilometer med hus,
// gator, vatten och grönytor. Leaflet sköter panorering och zoom, och varje kartbild ritas på en canvas här.
import L from "leaflet";
import leafletCss from "leaflet/dist/leaflet.css";

const BAS = "/kartdata/";
// Samma färger som kvartersbilderna (scripts/karta.mjs): papper, tusch och den grå-beige skalan.
const INK = "#121212", GATA = "#ECE9E2", GRONT = "#E9E6DF", VATTEN = "#DAD6CE", HUS = "#FFFFFF", HUSL = "#E2DED7";
const BREDD = [15, 11, 8, 4.5]; // gatornas bredd i meter, efter klass

const hamta = (() => {
  const minne = new Map();
  return (namn) => {
    if (!minne.has(namn)) minne.set(namn, fetch(BAS + namn).then((r) => (r.ok ? r.json() : null)).catch(() => { minne.delete(namn); return null; }));
    return minne.get(namn);
  };
})();

// Packad form [x0, y0, dx, dy, ...] (med huvud) -> punkter, flyttade till rätt plats i kartenheter.
function* punkter(a, head, ox, oy) {
  let x = a[head] + ox, y = a[head + 1] + oy;
  yield [x, y];
  for (let i = head + 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; yield [x, y]; }
}

const IKON = {
  ja: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  forst: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/></svg>',
  ko: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function stil() {
  if (document.getElementById("lediq-karta-stil")) return;
  const s = document.createElement("style");
  s.id = "lediq-karta-stil";
  s.textContent = leafletCss + `
.karta .leaflet-container{background:#fff;font:inherit;outline:0}
.karta .leaflet-tile{image-rendering:auto}
.karta .leaflet-control-zoom{border:0;box-shadow:none;margin:14px}
.karta .leaflet-control-zoom a{width:44px;height:44px;line-height:42px;margin-bottom:8px;border:0;border-radius:50%!important;background:#fff;color:#121212;font:500 22px/42px system-ui,sans-serif;box-shadow:0 0 0 1px #E6E3DE,0 8px 20px -10px rgba(0,0,0,.35)}
.karta .leaflet-control-zoom a:hover{background:#F3F3F0}
.karta .leaflet-control-zoom a.leaflet-disabled{opacity:.4}
.kn-ikon{width:0!important;height:0!important}
.kn-ikon .pin-l{cursor:pointer}
.kn-ikon:hover,.kn-ikon.on{z-index:1000!important}
.kn-ikon:hover .pin-l,.kn-ikon.on .pin-l{background:#121212;color:#fff}
.kn-ikon.on .pin-d{transform:scale(1.3)}
.kn-ikon.kl .pin-l{padding:0 13px}
.kn-ikon:focus-visible{outline:0}
.kn-ikon:focus-visible .pin-l{outline:3px solid #121212;outline-offset:3px}
.karta .leaflet-popup-content-wrapper{border-radius:18px;box-shadow:0 0 0 1px #E6E3DE,0 22px 44px -26px rgba(30,25,20,.55);padding:4px}
.karta .leaflet-popup-content{margin:10px 12px;font-size:14px;line-height:1.4;min-width:220px}
.karta .leaflet-popup-tip{box-shadow:none}
.karta .leaflet-popup-close-button{display:none}
.kn-lista{display:grid;gap:4px;margin:0;padding:0;list-style:none}
.kn-lista button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;width:100%;padding:8px 10px;border:0;border-radius:12px;background:none;text-align:left;cursor:pointer;font:inherit;color:#121212}
.kn-lista button:hover,.kn-lista button:focus-visible{background:#F3F3F0;outline:0}
.kn-lista b{font-weight:600}
.kn-lista span{grid-column:1/-1;font-size:13px;color:#55524C}
.kn-rubrik{margin:2px 10px 6px;font-size:13px;color:#55524C}
`;
  document.head.appendChild(s);
}

function mount(el, { acc = "#B5D6BC", onOpen = () => {}, kr = (n) => n + " kr" } = {}) {
  stil();
  const map = L.map(el, { zoomControl: true, attributionControl: false, minZoom: 11, maxZoom: 18, zoomSnap: 0.5, zoomDelta: 1,
    scrollWheelZoom: false, worldCopyJump: false, preferCanvas: false, tapTolerance: 12 });
  map.zoomControl.setPosition("topright");
  // Hjulet zoomar först när man har klickat i kartan, så att sidan går att skrolla förbi den.
  map.on("click focus", () => map.scrollWheelZoom.enable());
  map.on("mouseout", () => map.scrollWheelZoom.disable());
  map.setView([56.046, 12.705], 13);

  let index = null, oversikt = null;
  const ix = hamta("index.json").then((d) => { index = d; return d; });
  const ov = hamta("oversikt.json").then((d) => { oversikt = d; return d; });

  // Från kartenheter (en halv meter från d.o, y söderut) till latitud och longitud.
  const latlng = (d, x, y) => { const kx = 111320 * Math.cos((d.o[0] * Math.PI) / 180); return L.latLng(d.o[0] - (y * d.s) / 110574, d.o[1] + (x * d.s) / kx); };
  const enheter = (d, ll) => { const kx = 111320 * Math.cos((d.o[0] * Math.PI) / 180); return [((ll.lng - d.o[1]) * kx) / d.s, (-(ll.lat - d.o[0]) * 110574) / d.s]; };

  const Lager = L.GridLayer.extend({
    createTile(c, done) {
      const t = document.createElement("canvas");
      const dpr = Math.min(2, window.devicePixelRatio || 1), size = this.getTileSize();
      t.width = size.x * dpr; t.height = size.y * dpr;
      Promise.all([ix, ov]).then(([d, o]) => {
        if (!d) { done(null, t); return; }
        // Kartbilden räknas om till kartenheter med en rak skala kring bildens mitt. Över en kartbild är felet försumbart.
        const z = c.z, nw = L.point(c.x * size.x, c.y * size.y), mitt = nw.add(size.divideBy(2));
        const llM = map.unproject(mitt, z), [ux, uy] = enheter(d, llM);
        const pA = map.project(latlng(d, ux + 100, uy), z), pB = map.project(latlng(d, ux, uy + 100), z), p0 = map.project(latlng(d, ux, uy), z);
        const sx = (pA.x - p0.x) / 100, sy = (pB.y - p0.y) / 100; // bildpunkter per kartenhet
        const mpp = d.s / sx; // meter per bildpunkt
        const ctx = t.getContext("2d");
        ctx.scale(dpr, dpr);
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size.x, size.y);
        const X = (x) => (x - ux) * sx + size.x / 2, Y = (y) => (y - uy) * sy + size.y / 2;
        const halv = (size.x / 2) / sx + 60, halvY = (size.y / 2) / sy + 60;
        const box = [ux - halv, uy - halvY, ux + halv, uy + halvY];
        const ritaYtor = (lista, head, ox, oy, fyll, kant) => {
          ctx.beginPath();
          for (const a of lista) { let f = true; for (const [x, y] of punkter(a, head, ox, oy)) { if (f) { ctx.moveTo(X(x), Y(y)); f = false; } else ctx.lineTo(X(x), Y(y)); } ctx.closePath(); }
          if (fyll) { ctx.fillStyle = fyll; ctx.fill(); }
          if (kant) { ctx.strokeStyle = kant[0]; ctx.lineWidth = kant[1]; ctx.stroke(); }
        };
        const ritaLinjer = (lista, head, ox, oy, farg, bredd, streck) => {
          ctx.beginPath();
          for (const a of lista) { let f = true; for (const [x, y] of punkter(a, head, ox, oy)) { if (f) { ctx.moveTo(X(x), Y(y)); f = false; } else ctx.lineTo(X(x), Y(y)); } }
          ctx.strokeStyle = farg; ctx.lineWidth = bredd; ctx.setLineDash(streck || []); ctx.stroke(); ctx.setLineDash([]);
        };
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        if (z < 14 || !d.rutor) {
          // Hela staden: kust, vatten, större grönytor, järnväg och de stora vägarna.
          if (o) {
            ritaYtor(o.g, 0, 0, 0, GRONT);
            ritaYtor(o.w, 0, 0, 0, VATTEN, [INK, 0.6]);
            for (const k of [1, 0]) ritaLinjer(o.v.filter((a) => a[0] === k), 1, 0, 0, k ? "rgba(18,18,18,.32)" : "rgba(18,18,18,.55)", k ? 0.7 : 1.2);
            ritaLinjer(o.b, 0, 0, 0, INK, 0.9, [5, 3]);
            ritaLinjer(o.k, 0, 0, 0, INK, 1.2);
          }
          done(null, t); return;
        }
        const R = d.ruta, rutor = [];
        for (let cx = Math.floor(box[0] / R); cx <= Math.floor(box[2] / R); cx++)
          for (let cy = Math.floor(box[1] / R); cy <= Math.floor(box[3] / R); cy++) if (d.rutor.includes(cx + "_" + cy)) rutor.push([cx, cy]);
        Promise.all(rutor.map(([cx, cy]) => hamta(`r/${cx}_${cy}.json`).then((r) => [cx * R, cy * R, r || {}]))).then((delar) => {
          const lag = (k) => delar.map(([ox, oy, r]) => [ox, oy, r[k] || []]);
          for (const [ox, oy, g] of lag("g")) ritaYtor(g, 0, ox, oy, GRONT);
          for (const [ox, oy, w] of lag("w")) ritaYtor(w, 0, ox, oy, VATTEN, [INK, 0.7]);
          // Gatorna: ljusa band, breda som i verkligheten när man är nära, och som tunna tuschlinjer på avstånd.
          const nara = z >= 15;
          for (const k of [3, 2, 1, 0]) for (const [ox, oy, v] of lag("v")) {
            const l = v.filter((a) => a[0] === k);
            if (!l.length) continue;
            if (nara) ritaLinjer(l, 1, ox, oy, GATA, Math.max(1.5, BREDD[k] / mpp));
            else ritaLinjer(l, 1, ox, oy, k <= 1 ? "rgba(18,18,18,.5)" : "rgba(18,18,18,.22)", k <= 1 ? 1.1 : 0.6);
          }
          if (z >= 16) for (const [ox, oy, v] of lag("v")) ritaLinjer(v.filter((a) => a[0] === 4), 1, ox, oy, "rgba(18,18,18,.28)", 0.7, [1.5, 3]);
          for (const [ox, oy, b] of lag("b")) ritaLinjer(b, 0, ox, oy, INK, 1, [6, 3.5]);
          for (const [ox, oy, k] of lag("k")) ritaLinjer(k, 0, ox, oy, INK, 1.3);
          // Husen: vita tak med tuschkant när man är nära, och grå ytor på avstånd.
          for (const [ox, oy, h] of lag("h")) {
            if (z >= 15.5) ritaYtor(h, 1, ox, oy, HUS, [INK, z >= 16.5 ? 0.85 : 0.6]);
            else ritaYtor(h, 1, ox, oy, HUSL);
          }
          done(null, t);
        });
      });
      return t;
    },
  });
  new Lager({ tileSize: 256, updateWhenZooming: false, keepBuffer: 3 }).addTo(map);

  // Nålarna: en per hus. Ligger flera lediga i samma hus står det hur många, och den lägsta hyran.
  const nalar = L.layerGroup().addTo(map);
  let lediga = [], hus = [], valt = null, forsta = true;
  const grupp = (lista) => {
    const ut = [];
    for (const h of lista) {
      if (!h.lat || !h.lng) continue;
      const g = ut.find((a) => Math.abs(a.lat - h.lat) < 0.00025 && Math.abs(a.lng - h.lng) < 0.00045);
      if (g) { g.alla.push(h); g.lagst = Math.min(g.lagst, h.rent); } else ut.push({ lat: h.lat, lng: h.lng, alla: [h], lagst: h.rent });
    }
    for (const g of ut) g.alla.sort((a, b) => a.rent - b.rent);
    return ut;
  };
  const ikon = (html, kl) => L.divIcon({ className: "kn-ikon" + (kl ? " " + kl : ""), html, iconSize: [0, 0], iconAnchor: [0, 0] });
  // Långt ut står bara hyran eller antalet, nära även "från" och den lägsta hyran.
  const etikett = (g, kort) => {
    const b = g.alla.find((h) => h.s === "ja" || h.s === "forst") || g.alla[0];
    const ic = IKON[b.s] || "";
    return g.alla.length > 1
      ? `<span class="pin-l">${ic}${g.alla.length} lediga${kort ? "" : `<span class="pin-fr"> från ${esc(kr(g.lagst))}</span>`}</span><span class="pin-d"></span>`
      : `<span class="pin-l">${ic}${esc(kr(b.rent))}</span><span class="pin-d"></span>`;
  };
  const popup = (g) => {
    const div = document.createElement("div");
    div.innerHTML = `<p class="kn-rubrik">${g.alla.length} lediga i samma hus</p><ul class="kn-lista">${g.alla.map((h) => `<li><button type="button" data-id="${esc(h.id)}"><b>${esc(h.title)}</b><b>${esc(kr(h.rent))}</b><span>${h.rooms} rum · ${h.m2} m² · ${esc(h.host)}</span></button></li>`).join("")}</ul>`;
    div.addEventListener("click", (e) => { const b = e.target.closest("button[data-id]"); if (b) { map.closePopup(); onOpen(b.dataset.id); } });
    return div;
  };
  // Nära: en nål per hus. Långt ut, där nålarna skulle krocka, slås de ihop till en bubbla som zoomar in när man klickar.
  const rita = () => {
    nalar.clearLayers();
    const z = map.getZoom(), pts = hus.map((g) => ({ g, p: map.project([g.lat, g.lng], z) }));
    const kluster = [];
    for (const a of pts) {
      const k = z < 16 ? kluster.find((c) => Math.abs(c.p.x - a.p.x) < (z < 14 ? 104 : 120) && Math.abs(c.p.y - a.p.y) < 42) : null;
      if (k) { k.alla.push(a.g); } else kluster.push({ p: a.p, alla: [a.g] });
    }
    for (const k of kluster) {
      if (k.alla.length === 1) {
        const g = k.alla[0], ar = valt && g.alla.some((h) => h.id === valt);
        const m = L.marker([g.lat, g.lng], { icon: ikon(etikett(g, z < 15), ar ? "on" : ""), keyboard: true, title: g.alla.map((h) => h.title).join(", "), riseOnHover: true, zIndexOffset: ar ? 1000 : 0 });
        m.on("click", () => { if (g.alla.length === 1) onOpen(g.alla[0].id); else L.popup({ offset: [0, -40], autoPanPadding: [24, 24] }).setLatLng([g.lat, g.lng]).setContent(popup(g)).openOn(map); });
        m.on("keypress", (e) => { if (e.originalEvent.key === "Enter") m.fire("click"); });
        nalar.addLayer(m);
      } else {
        const n = k.alla.reduce((s, g) => s + g.alla.length, 0), lagst = Math.min(...k.alla.map((g) => g.lagst));
        const lat = k.alla.reduce((s, g) => s + g.lat, 0) / k.alla.length, lng = k.alla.reduce((s, g) => s + g.lng, 0) / k.alla.length;
        const m = L.marker([lat, lng], { icon: ikon(`<span class="pin-l">${n} lediga${z >= 14 ? `<span class="pin-fr"> från ${esc(kr(lagst))}</span>` : ""}</span><span class="pin-d"></span>`, "kl"), keyboard: true, title: `${n} lediga här, zooma in` });
        m.on("click", () => map.flyToBounds(L.latLngBounds(k.alla.map((g) => [g.lat, g.lng])).pad(0.35), { maxZoom: 16.5, duration: 0.6 }));
        m.on("keypress", (e) => { if (e.originalEvent.key === "Enter") m.fire("click"); });
        nalar.addLayer(m);
      }
    }
  };
  map.on("zoomend", rita);

  const visa = (nya, fokus) => {
    lediga = nya || [];
    hus = grupp(lediga);
    valt = fokus && fokus.id ? fokus.id : null;
    const f = valt ? lediga.find((h) => h.id === valt) : null;
    if (f && f.lat) map.setView([f.lat, f.lng], 16.5, { animate: !forsta });
    else if (forsta && hus.length) map.fitBounds(L.latLngBounds(hus.map((g) => [g.lat, g.lng])).pad(0.12), { maxZoom: 15 });
    if (hus.length) forsta = false;
    rita();
  };
  // Kartan kan ha visats medan rutan hade fel storlek (till exempel under en animering).
  const ro = new ResizeObserver(() => map.invalidateSize());
  ro.observe(el);
  return { visa, destroy: () => { ro.disconnect(); map.remove(); } };
}

window.LediqKarta = { mount };
