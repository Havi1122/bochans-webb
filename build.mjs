// Bygger sajten.
//  site/  – det som publiceras: startsidan (React, färdigrenderad och sedan levande), undersidorna (ren HTML),
//           en tecknad kvartersbild per annons, typsnitt och bilder
//  dist/  – startsidan som en enda fil (för förhandsvisningen i Claude)
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { kartbild } from "./scripts/karta.mjs";

import { KONTAKT, NAMN, DOMAN, SAJT, ACC, ACC2 } from "./src/sajt.mjs";

const SITE = SAJT;
// Kontaktadressen ska stå på sidan Om Lediq, dit hämtarens User-Agent pekar. Saknas den påminner bygget om det.
if (!KONTAKT) console.warn(`OBS: kontaktadress saknas i src/sajt.mjs. Sidan Om ${NAMN} säger att den läggs upp inom kort.`);
const data = JSON.parse(readFileSync("data/annonser.json", "utf8"));
// När värdarnas sidor senast lästes: hämtaren skriver det i data/status.json. Saknas den gäller annonsfilens egen tid.
const kollad = existsSync("data/status.json") ? JSON.parse(readFileSync("data/status.json", "utf8")).kollad : data.uppdaterad;
const byggd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date()); // 2026-11-30

const common = { bundle: true, jsx: "automatic", minify: true, legalComments: "none", logLevel: "warning",
  define: { "process.env.NODE_ENV": '"production"', __KOLLAD__: JSON.stringify(kollad), __BYGGD__: JSON.stringify(byggd) } };
mkdirSync("dist", { recursive: true });
await build({ ...common, entryPoints: ["src/client.jsx"], format: "iife", target: "es2020", outfile: "dist/client.js" });
await build({ ...common, entryPoints: ["src/server.jsx"], platform: "node", format: "cjs", target: "node20", outfile: "dist/server.cjs" });
const ut = JSON.parse(execFileSync(process.execPath, ["dist/server.cjs"], { encoding: "utf8", maxBuffer: 64e6 }));

// Accentfärgen står i src/sajt.mjs. Värdena i styles.css är bara platshållare som byts här.
const css = readFileSync("src/styles.css", "utf8").replace(/--acc:#[0-9A-Fa-f]{6}/, "--acc:" + ACC).replace(/--acc2:#[0-9A-Fa-f]{6}/, "--acc2:" + ACC2);
if (!css.includes("--acc:" + ACC + ";") || !css.includes("--acc2:" + ACC2 + ";")) throw new Error("Accentfärgen gick inte att sätta i styles.css");
const js = readFileSync("dist/client.js", "utf8");

// Typsnitt: [familj, paket, vikt, förladda]
const FONTS = [
  ["Inter Tight", "inter-tight", 500], ["Inter Tight", "inter-tight", 600, true], ["Inter Tight", "inter-tight", 700],
  ["Inter", "inter", 400, true], ["Inter", "inter", 500], ["Inter", "inter", 600],
];
const fontPath = (pkg, w) => `node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`;
const face = (fam, w, src) =>
  `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url(${src}) format("woff2")}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const START = { path: "", title: `${NAMN} – Lediga hyresrätter i Helsingborg`, desc: "Lediga hyresrätter i Helsingborg, direkt från värdarna, och vilka du kan få." };
const head = ({ path, title, desc }) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/${path}">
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
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;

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
const siteHtml = page({ meta: START, body: `<div id="root">${ut.start}</div>`, preload, fonts: siteFonts, script: { body: `<script>${safeJs}</script>\n` } });
// Före det inbäddade skriptet får det inte finnas någon annan skripttagg.
if (/<script/i.test(siteHtml.slice(0, siteHtml.indexOf("<script>")))) throw new Error("Startsidan får inte peka på en egen skriptfil, se kommentaren ovan.");
writeFileSync("site/index.html", siteHtml);

// Undersidorna: färdig HTML utan skript.
for (const s of ut.sidor) {
  mkdirSync("site/" + s.path, { recursive: true });
  writeFileSync(`site/${s.path}index.html`, page({ meta: s, body: s.html, preload, fonts: siteFonts, cls: "doc-page" }));
}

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
  [START, ...ut.sidor].map((s) => `<url><loc>${SITE}/${s.path}</loc><lastmod>${byggd}</lastmod></url>`).join("")}</urlset>\n`);

// 2) En enda fil för förhandsvisningen i Claude
const inlineFonts = FONTS.map(([fam, pkg, w]) =>
  face(fam, w, `data:font/woff2;base64,${readFileSync(fontPath(pkg, w)).toString("base64")}`)).join("\n");
writeFileSync("dist/index.html", page({ meta: START, body: `<div id="root">${ut.start}</div>`, fonts: inlineFonts, script: { body: `<script>${safeJs}</script>\n` } }));

console.log(JSON.stringify({ startsida: Math.round(siteHtml.length / 1024) + " kB", js: js.length, css: css.length, start: ut.start.length, sidor: ut.sidor.length, annonser: data.hem.length, kartor: Math.round(kartor / 1024) + " kB", kollad }));
