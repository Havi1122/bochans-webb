# Bochans

Alla lediga hyresrätter i Helsingborg, och vilka du kan få. Sajten ligger på [bochans.se](https://bochans.se).

## Så hänger det ihop

- `src/` – sidan (React). `App.jsx` är innehållet, `styles.css` utseendet.
- `public/` – ikoner, delningsbild, manifest och 404-sida. Kopieras rakt in i sajten.
- `brand/` – app-ikonen som SVG och i 1024 px, plus skripten som ritar ikonerna.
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
