// Bygger sajten.
//  site/  – det som publiceras: startsidan (React, färdigrenderad och sedan levande), undersidorna (ren HTML),
//           en tecknad kvartersbild per annons, typsnitt och bilder
//  dist/  – startsidan som en enda fil (för förhandsvisningen i Claude)
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { kartbild, lage } from "./scripts/karta.mjs";
import { stadsmodell } from "./scripts/stadsmodell.mjs";
import { flygland } from "./scripts/flygland.mjs";
import { kartrutor } from "./scripts/kartrutor.mjs";

import { KONTAKT, NAMN, DOMAN, SAJT, ACC, ACC2 } from "./src/sajt.mjs";

const SITE = SAJT;
// Bevakningen: adressen till funktionen hos Supabase som tar emot anmälningar. Sätts av GitHub (repots variabel
// SUPABASE_PROJECT_REF, se README). Utan den visar sajten att bevakningen öppnar snart, som förut.
const REF = (process.env.SUPABASE_PROJECT_REF || "").trim();
const BEVAKNING = /^[a-z0-9]{10,40}$/.test(REF) ? `https://${REF}.supabase.co/functions/v1/bevakning` : "";
// Kontaktadressen ska stå på sidan Om Lediq, dit hämtarens User-Agent pekar. Saknas den påminner bygget om det.
if (!KONTAKT) console.warn(`OBS: kontaktadress saknas i src/sajt.mjs. Sidan Om ${NAMN} säger att den läggs upp inom kort.`);
const data = JSON.parse(readFileSync("data/annonser.json", "utf8"));
// När värdarnas sidor senast lästes: hämtaren skriver det i data/status.json. Saknas den gäller annonsfilens egen tid.
const kollad = existsSync("data/status.json") ? JSON.parse(readFileSync("data/status.json", "utf8")).kollad : data.uppdaterad;
const byggd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date()); // 2026-11-30
const byggtid = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" }).format(new Date()); // 21:58, står i felsökningsraden

// Sajten byggs med en av två städer i hjälten (__RITAD__ i koden): "foto" är flygbilden över centrum, "ritad" är pappersmodellen
// av hela staden, där varje ledig lägenhet står på sin riktiga plats. HERO är den som ligger på startsidan,
// den andra byggs till /prov/ så att den går att titta på innan den byts in.
const HERO = "foto";
// Flygkartan: staden kring annonserna tecknad efter Helsingborgs stads öppna flygfoto från 2020 (CC BY 4.0), som rutor under
// public/flyg/. (Verktyget i public/verktyg/flygkarta/ gör samma rutor av Lantmäteriets nyare foton, om de ska bytas.) Med HERO = "flyg" börjar startsidan med flygbilden över centrum och fortsätter med en flygtur
// över kartan. Så länge HERO är "foto" byggs flygturen till /prov/, om kartans rutor finns.
// (Den ritade staden valdes bort 1 dec 2026. PROV = "ritad" bygger den till /prov/ igen.)
const FLYGKARTA = existsSync("public/flyg/index.json");
// Tills Helsingborgs rutor finns kan provsidan visa flygturen på ett stycke av Göteborg (public/flyg-prov/, av Göteborgs Stads
// öppna flygfoto). Annonserna flyttas dit och trycks ihop, så lägena stämmer inte: det är bara till för att se hur det känns.
const FLYGPROV = !FLYGKARTA && existsSync("public/flyg-prov/index.json")
  ? { bas: "/flyg-prov/", riktning: 0, fran: [56.0462, 12.6945], till: [57.6957, 11.9606], skala: 0.42, kalla: "Prov: kartan visar Göteborg så länge. Flygfoto: Göteborgs Stad." } : null;
const PROV = (FLYGKARTA || FLYGPROV) && HERO !== "flyg" ? "flyg" : null;
const bygg = async (hero, namn) => {
  const common = { bundle: true, jsx: "automatic", minify: true, legalComments: "none", logLevel: "warning",
    define: { "process.env.NODE_ENV": '"production"', __KOLLAD__: JSON.stringify(kollad), __BYGGD__: JSON.stringify(byggd), __BYGGTID__: JSON.stringify(byggtid), __RITAD__: String(hero === "ritad"), __FLYG__: String(hero === "flyg"), __FLYGKARTA__: String(FLYGKARTA), __FLYGPROV__: JSON.stringify(hero === "flyg" ? FLYGPROV : null), __BEVAKNING__: JSON.stringify(BEVAKNING) } };
  await build({ ...common, entryPoints: ["src/client.jsx"], format: "iife", target: "es2020", outfile: `dist/client${namn}.js` });
  await build({ ...common, entryPoints: ["src/server.jsx"], platform: "node", format: "cjs", target: "node20", outfile: `dist/server${namn}.cjs` });
  return { ut: JSON.parse(execFileSync(process.execPath, [`dist/server${namn}.cjs`], { encoding: "utf8", maxBuffer: 64e6 })), js: readFileSync(`dist/client${namn}.js`, "utf8") };
};
mkdirSync("dist", { recursive: true });
// Läget i siffror för varje annons (avstånd till Knutpunkten, station, havet, grönområde). Sajten läser filen när den paketeras.
writeFileSync("dist/lage.json", JSON.stringify(Object.fromEntries(data.hem.filter((h) => h.lat && h.lng).map((h) => [h.id, lage(h.lat, h.lng)]))));
const { ut, js } = await bygg(HERO, "");

// Accentfärgen står i src/sajt.mjs. Värdena i styles.css är bara platshållare som byts här.
const css = readFileSync("src/styles.css", "utf8").replace(/--acc:#[0-9A-Fa-f]{6}/, "--acc:" + ACC).replace(/--acc2:#[0-9A-Fa-f]{6}/, "--acc2:" + ACC2);
if (!css.includes("--acc:" + ACC + ";") || !css.includes("--acc2:" + ACC2 + ";")) throw new Error("Accentfärgen gick inte att sätta i styles.css");

// Typsnitt: [familj, paket, vikt, förladda]
const FONTS = [
  ["Inter Tight", "inter-tight", 500], ["Inter Tight", "inter-tight", 600, true], ["Inter Tight", "inter-tight", 700],
  ["Inter", "inter", 400, true], ["Inter", "inter", 500], ["Inter", "inter", 600],
];
const fontPath = (pkg, w) => `node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`;
const face = (fam, w, src) =>
  `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url(${src}) format("woff2")}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const START = { path: "", title: `${NAMN} – Lediga hyresrätter i Helsingborg`, desc: "Lediga hyresrätter i Helsingborg, direkt från värdarna, och vilka du kan få.",
  ld: JSON.stringify({ "@context": "https://schema.org", "@graph": [
    { "@type": "WebSite", "@id": SITE + "/#webb", name: NAMN, url: SITE + "/", inLanguage: "sv-SE", description: "Lediga hyresrätter i Helsingborg, direkt från värdarna, och vilka du kan få." },
    { "@type": "Organization", "@id": SITE + "/#lediq", name: NAMN, url: SITE + "/", logo: SITE + "/icon-512.png", areaServed: "Helsingborg" }] }) };
const head = ({ path, title, desc, robots, bild, ld }) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${robots ? `<meta name="robots" content="${robots}">\n` : ""}<link rel="canonical" href="${SITE}/${path}">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#FFFFFF">
<meta name="apple-mobile-web-app-title" content="${NAMN}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAMN}">
<meta property="og:locale" content="sv_SE">
<meta property="og:url" content="${SITE}/${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${bild ? esc(bild) : SITE + "/og.png"}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">${ld ? `\n<script type="application/ld+json">${ld.replace(/</g, "\\u003c")}</script>` : ""}`;

const page = ({ meta, body, preload = "", fonts, script = {}, cls = "" }) => `<!DOCTYPE html>
<html lang="sv">
<head>
${head(meta)}
${preload}<style>
${css}
${fonts}
</style>
${script.head || ""}</head>
<body${cls ? ` class="${cls}"` : ""}>
${body}
${script.body || ""}</body>
</html>
`;

// 1) Sajten
rmSync("site", { recursive: true, force: true });
mkdirSync("site/fonts", { recursive: true });
cpSync("public", "site", { recursive: true });
// Flygkartan får veta var det är land, så att havet lämnas som rent papper.
let flygkB = 0;
if (FLYGKARTA) {
  flygkB = flygland("site/flyg");
  const ix = JSON.parse(readFileSync("site/flyg/index.json", "utf8"));
  writeFileSync("site/flyg/index.json", JSON.stringify({ ...ix, land: "land.json" }));
}
// Skriptet ligger i själva sidan, sist i <body>, och inte i en egen fil.
// GitHub Pages mellanlagrar sidan i tio minuter eller mer efter en publicering, och varje publicering ersätter alla filer.
// När skriptet låg i en fil med innehållets kontrollsumma i namnet pekade den mellanlagrade sidan därför på en fil
// som inte längre fanns. Då visades sidan men stod stilla: ingen rörelse i staden, ingen sökning, ingen annonsvy.
// Frågesträngar (app.js?v=…) hjälper inte, eftersom mellanlagret bortser från dem. Nu följer skriptet alltid med sin sida.
const safeJs = js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
const siteFonts = FONTS.map(([fam, pkg, w]) => {
  copyFileSync(fontPath(pkg, w), `site/fonts/${pkg}-${w}.woff2`);
  return face(fam, w, `/fonts/${pkg}-${w}.woff2`);
}).join("\n");
const preload = FONTS.filter((f) => f[3])
  .map(([, pkg, w]) => `<link rel="preload" href="/fonts/${pkg}-${w}.woff2" as="font" type="font/woff2" crossorigin>\n`).join("");
// Startsidan börjar alltid högst upp när man går in på den eller laddar om den. Annars hoppar webbläsaren tillbaka dit man
// var, eller till ett ställe som står kvar i adressen (#lediga, #meny), och stannar dessutom ofta en bit ifrån eftersom
// sidan scrollar mjukt och sidan hinner ändra sig under tiden. Därför:
// - webbläsaren får inte själv hoppa tillbaka dit man var (scrollRestoration),
// - en länk hit från en annan sida till ett ställe på sidan (/#lediga) går dit direkt, utan mjuk scroll, och sedan tas
//   #lediga bort ur adressen, så att sidan börjar högst upp om man laddar om,
// - laddar man om en adress som ändå har kvar ett sådant ställe börjar sidan högst upp.
// #annons-… står kvar, för den öppnar annonsen. Skriptet ligger först i sidan, så att det hinner före webbläsaren, och
// gör om det en gång när sidan har laddat klart, eftersom den kan ha ändrat sig. Har man själv börjat scrolla rörs den inte.
const TOPP = `<script>(function(){try{var H=history,D=document.documentElement,
n=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0],h=location.hash,mal=null,egen=false;
if("scrollRestoration" in H)H.scrollRestoration="manual";
if(h&&!/^#annons-/.test(h)){if(!n||n.type!=="reload")mal=decodeURIComponent(h.slice(1));H.replaceState(H.state,"",location.pathname+location.search)}
["wheel","touchstart","keydown","pointerdown"].forEach(function(t){addEventListener(t,function(){egen=true},{passive:true,capture:true})});
var dit=function(){if(egen)return;var el=mal&&document.getElementById(mal);D.style.scrollBehavior="auto";if(el)el.scrollIntoView({block:"start"});else if(window.scrollY)window.scrollTo(0,0);D.style.scrollBehavior=""};
document.addEventListener("DOMContentLoaded",dit);addEventListener("load",function(){dit();setTimeout(dit,80)})}catch(e){}})()</script>\n`;
const siteHtml = page({ meta: START, body: `<div id="root">${ut.start}</div>`, preload, fonts: siteFonts, script: { head: TOPP, body: `<script>${safeJs}</script>\n` } });
// Startsidan får inte peka på någon egen skriptfil (strukturerad data i <script type="application/ld+json"> är inget skript).
if (/<script\b[^>]*\bsrc=/i.test(siteHtml)) throw new Error("Startsidan får inte peka på en egen skriptfil, se kommentaren ovan.");
writeFileSync("site/index.html", siteHtml);

// Undersidorna: färdig HTML utan skript. Bevakningens två sidor får ett litet skript som pratar med bevakningen.
const bevSkript = (typ) => `<script>(function(){var U=${JSON.stringify(BEVAKNING)},typ=${JSON.stringify(typ)},txt=document.getElementById("bev-text"),vid=document.getElementById("bev-vidare");
function klar(m){txt.textContent=m;vid.hidden=false}
var t=new URLSearchParams(location.search).get("t")||"";
if(!U){klar("Bevakningen är inte igång än. Den öppnar snart.");return}
if(!/^[A-Za-z0-9_-]{20,80}$/.test(t)){klar("Länken är inte hel. Kopiera hela länken från mejlet och försök igen.");return}
function skicka(){return fetch(U,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(typ==="bekrafta"?{bekrafta:t}:{avsluta:t})}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{ok:r.ok,j:j}})})}
var natfel="Det gick inte att nå bevakningen just nu. Försök igen om en stund.";
if(typ==="bekrafta"){skicka().then(function(x){klar(x.ok?"Klart! Din bevakning är igång. Vi mejlar dig när en ny lägenhet matchar det du söker.":(x.j.fel||"Det gick inte att bekräfta. Länken kan vara för gammal, så starta bevakningen igen på startsidan."))}).catch(function(){klar(natfel)})}
else{var b=document.getElementById("bev-knapp");b.disabled=false;b.addEventListener("click",function(){b.disabled=true;skicka().then(function(x){if(x.ok){b.hidden=true;klar("Klart. Bevakningen är avslutad, och vi har raderat din mejladress.")}else{b.disabled=false;klar(x.j.fel||"Det gick inte att avsluta. Försök igen.")}}).catch(function(){b.disabled=false;klar(natfel)})})}})();</script>\n`;
for (const s of ut.sidor) {
  mkdirSync("site/" + s.path, { recursive: true });
  writeFileSync(`site/${s.path}index.html`, page({ meta: s, body: s.html, preload, fonts: siteFonts, cls: "doc-page", script: s.bev ? { body: bevSkript(s.bev) } : {} }));
}

// Den ritade staden: kartan i rutor, som hjälten laddar efter hand. Och provsidan med den hjälte som inte ligger på startsidan.
const stad = HERO === "ritad" || PROV === "ritad" ? stadsmodell("site/stad") : null;
if (PROV) {
  const p = await bygg(PROV, "-prov");
  mkdirSync("site/prov", { recursive: true });
  writeFileSync("site/prov/index.html", page({ meta: { ...START, path: "prov/", title: "Prov: " + START.title, robots: "noindex" }, body: `<div id="root">${p.ut.start}</div>`, preload, fonts: siteFonts,
    script: { head: TOPP, body: `<script>${p.js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--")}</script>\n` } }));
}

// Kartvyn: skriptet laddas först när någon väljer kartan, och underlaget hämtas ruta för ruta.
// Filnamnet är fast (karta.js), så att en mellanlagrad startsida alltid hittar det. Se kommentaren om GitHub Pages ovan.
await build({ entryPoints: ["src/karta.js"], bundle: true, minify: true, format: "iife", target: "es2019", legalComments: "none", logLevel: "warning",
  loader: { ".css": "text" }, outfile: "site/karta.js" });
const kartdata = kartrutor("site/kartdata");
// Bevakningens utskick (scripts/bevaka.mjs), med dagens annonser inbakade. Körs efter publiceringen, se hamta.yml.
await build({ entryPoints: ["scripts/bevaka.mjs"], bundle: true, platform: "node", format: "esm", target: "node20", logLevel: "warning", outfile: "dist/bevaka.mjs" });

// En tecknad kvartersbild per annons.
mkdirSync("site/karta", { recursive: true });
let kartor = 0;
for (const h of data.hem) {
  if (h.lat && h.lng) { const svg = kartbild(h.lat, h.lng); writeFileSync(`site/karta/${h.id}.svg`, svg); kartor += svg.length; }
}

writeFileSync("site/CNAME", DOMAN + "\n");
writeFileSync("site/.nojekyll", "");
writeFileSync("site/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync("site/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${
  [START, ...ut.sidor].filter((s) => !s.robots).map((s) => `<url><loc>${SITE}/${s.path}</loc><lastmod>${byggd}</lastmod></url>`).join("")}</urlset>\n`);

// 2) En enda fil för förhandsvisningen i Claude
const inlineFonts = FONTS.map(([fam, pkg, w]) =>
  face(fam, w, `data:font/woff2;base64,${readFileSync(fontPath(pkg, w)).toString("base64")}`)).join("\n");
writeFileSync("dist/index.html", page({ meta: START, body: `<div id="root">${ut.start}</div>`, fonts: inlineFonts, script: { body: `<script>${safeJs}</script>\n` } }));

console.log(JSON.stringify({ startsida: Math.round(siteHtml.length / 1024) + " kB", hero: HERO, prov: PROV, flygland: flygkB ? flygkB + " kB" : undefined, stad, js: js.length, css: css.length, start: ut.start.length, sidor: ut.sidor.length, bevakning: BEVAKNING ? "på" : "av", annonser: data.hem.length, kartvy: kartdata, kartor: Math.round(kartor / 1024) + " kB", kollad }));
