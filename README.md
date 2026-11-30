# Bochans

Alla lediga hyresrätter i Helsingborg, och vilka du kan få. Sajten ligger på [bochans.se](https://bochans.se).

## Så hänger det ihop

- `src/` – sidan (React). `App.jsx` är innehållet, `styles.css` utseendet och `stad.js` ritar staden på startsidan.
- `public/` – ikoner, delningsbild, manifest och 404-sida. Kopieras rakt in i sajten.
- `brand/` – loggan ("Bochans." i Inter Tight ExtraBold med en punkt i färg) och app-ikonen "Bo." som SVG och i 1024 px, plus skripten som ritar dem.
  Kör `python3 brand/make_assets.py` och `python3 brand/og.py` efter en ändring i loggan.
- `public/img/` – fotona på exempelannonserna och stadsbilderna till startsidan. Fotona kommer från Unsplash och används enligt Unsplash-licensen; id:n finns i `brand/foton.json`.
- Staden på startsidan är en tuschteckning av Helsingborg som får fotots färger där det finns en ledig lägenhet, och som rör sig långsamt i djupled. Den ritas med WebGL i `src/stad.js`. Utan WebGL, eller med datasparläge på, visas teckningen som stillbild.
  - Nålarnas lägen står i `PINS` i `src/App.jsx`, som andelar av stadsbilden.
  - Teckningen (`stad-linje`), fotot (`stad-foto`) och djupkartan (`stad-djup`) tas fram ur samma flygfoto av `brand/stad.py`. Skriptet behöver PyTorch, ONNX Runtime och två öppna modeller som inte ligger i repot; vilka står överst i filen.
- Varje annons har en egen länk, till exempel `bochans.se/#annons-soder`, som öppnar annonsvyn direkt.
- `build.mjs` – bygger `site/` (för bochans.se) och `dist/index.html` (en enda fil för förhandsvisning).

Sidan renderas färdigt vid bygget, så innehållet syns direkt. Skript och typsnitt laddas efteråt.

## Publicering

Varje push till `main` bygger sajten och publicerar den på GitHub Pages via `.github/workflows/deploy.yml`.
Domänen bochans.se är registrerad hos One och pekar hit via A-, AAAA- och CNAME-poster.

## Bygga lokalt

```
npm ci
npm run build
```
