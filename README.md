# Bochans

Alla lediga hyresrätter i Helsingborg, och vilka du kan få. Sajten ligger på [bochans.se](https://bochans.se).

## Så hänger det ihop

- `src/` – sidan (React). `App.jsx` är innehållet, `styles.css` utseendet.
- `public/` – ikoner, delningsbild, manifest och 404-sida. Kopieras rakt in i sajten.
- `brand/` – loggan ("bochans." i Inter Tight ExtraBold med en punkt i färg) och app-ikonen "b." som SVG och i 1024 px, plus skripten som ritar dem.
  Kör `python3 brand/make_assets.py` och `python3 brand/og.py` efter en ändring i loggan.
- `public/img/` – fotona på exempelannonserna och hjältebilden över Helsingborg. De kommer från Unsplash och används enligt Unsplash-licensen; id:n finns i `brand/foton.json`.
- Hjälten kan visa riktig film: lägg en komprimerad loop i `public/film/` och sätt `FILM` i `src/App.jsx`. Krediteringen i `FILM_CREDIT` visas då i hjälten.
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
