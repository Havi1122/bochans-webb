// Bygger Bochans.
//  site/  – sajten för bochans.se: HTML med färdigrenderat innehåll, skript och typsnitt som egna filer
//  dist/  – samma sida som en enda fil (för förhandsvisningen i Claude)
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const common = { bundle: true, jsx: "automatic", minify: true, legalComments: "none",
  define: { "process.env.NODE_ENV": '"production"' }, logLevel: "warning" };
mkdirSync("dist", { recursive: true });
await build({ ...common, entryPoints: ["src/client.jsx"], format: "iife", target: "es2020", outfile: "dist/client.js" });
await build({ ...common, entryPoints: ["src/server.jsx"], platform: "node", format: "cjs", target: "node20", outfile: "dist/server.cjs" });
const ssr = execFileSync(process.execPath, ["dist/server.cjs"], { encoding: "utf8" });

const css = readFileSync("src/styles.css", "utf8");
const js = readFileSync("dist/client.js", "utf8");

// Typsnitt: [familj, paket, vikt, förladda]
const FONTS = [
  ["Inter Tight", "inter-tight", 500], ["Inter Tight", "inter-tight", 600, true], ["Inter Tight", "inter-tight", 700],
  ["Inter", "inter", 400, true], ["Inter", "inter", 500], ["Inter", "inter", 600],
];
const fontPath = (pkg, w) => `node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`;
const face = (fam, w, src) =>
  `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url(${src}) format("woff2")}`;

const HEAD = `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bochans – Lediga hyresrätter i Helsingborg</title>
<meta name="description" content="Alla lediga hyresrätter i Helsingborg, och vilka du kan få.">
<link rel="canonical" href="https://bochans.se/">
<link rel="icon" href="favicon.ico" sizes="32x32">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<meta name="theme-color" content="#FFFFFF">
<meta name="apple-mobile-web-app-title" content="Bochans">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bochans">
<meta property="og:locale" content="sv_SE">
<meta property="og:url" content="https://bochans.se/">
<meta property="og:title" content="Bochans – Lediga hyresrätter i Helsingborg">
<meta property="og:description" content="Alla lediga hyresrätter i Helsingborg, och vilka du kan få.">
<meta property="og:image" content="https://bochans.se/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;

const page = ({ preload = "", fonts, script }) => `<!DOCTYPE html>
<html lang="sv">
<head>
${HEAD}
${preload}<style>
${css}
${fonts}
</style>
${script.head || ""}</head>
<body>
<div id="root">${ssr}</div>
${script.body || ""}</body>
</html>
`;

// 1) bochans.se
rmSync("site", { recursive: true, force: true });
mkdirSync("site/fonts", { recursive: true });
cpSync("public", "site", { recursive: true });
const hash = createHash("sha256").update(js).digest("hex").slice(0, 10);
writeFileSync(`site/app.${hash}.js`, js);
const siteFonts = FONTS.map(([fam, pkg, w]) => {
  copyFileSync(fontPath(pkg, w), `site/fonts/${pkg}-${w}.woff2`);
  return face(fam, w, `fonts/${pkg}-${w}.woff2`);
}).join("\n");
const preload = FONTS.filter((f) => f[3])
  .map(([, pkg, w]) => `<link rel="preload" href="fonts/${pkg}-${w}.woff2" as="font" type="font/woff2" crossorigin>\n`).join("");
const siteHtml = page({ preload, fonts: siteFonts, script: { head: `<script src="app.${hash}.js" defer></script>\n` } });
writeFileSync("site/index.html", siteHtml);
writeFileSync("site/CNAME", "bochans.se\n");
writeFileSync("site/.nojekyll", "");
writeFileSync("site/robots.txt", "User-agent: *\nAllow: /\nSitemap: https://bochans.se/sitemap.xml\n");
writeFileSync("site/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://bochans.se/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>\n`);

// 2) En enda fil för förhandsvisningen i Claude
const inlineFonts = FONTS.map(([fam, pkg, w]) =>
  face(fam, w, `data:font/woff2;base64,${readFileSync(fontPath(pkg, w)).toString("base64")}`)).join("\n");
const safeJs = js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
writeFileSync("dist/index.html", page({ fonts: inlineFonts, script: { body: `<script>${safeJs}</script>\n` } }));

console.log(JSON.stringify({ app: `app.${hash}.js`, js: js.length, css: css.length, ssr: ssr.length, html: siteHtml.length }));
