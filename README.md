# Lediq

Lediga hyresrätter i Helsingborg, och vilka du kan få. Sajten ligger på [lediq.se](https://lediq.se).
Tjänsten hette Bochans när den startade i november 2026, och repot har kvar det namnet.

## Så hänger det ihop

**Annonserna**

- `scripts/hamta.mjs` läser listan över lediga lägenheter på hyresvärdarnas egna sidor och skriver `data/annonser.json`.
  Vi tar fakta (adress, rum, yta, hyra, datum, läge) och länken till värdens annons. Värdens texter tar vi inte.
  Hämtaren presenterar sig som `LediqBot`, följer robots.txt och läser en sida per värd och körning.
  Regler i en värds robots.txt som är skrivna för det tidigare namnet `BochansBot` gäller fortfarande.
  För värdar som har sagt ja till bilder (`bilder: true` i `src/vardar.mjs`) läser den också varje ny annons sida en gång
  och noterar vilken bild sidan anger som förhandsbild. Bilden kopieras inte: sajten visar den direkt från värdens server.
- `src/vardar.mjs` är registret över värdarna: var listan finns och vilka krav värden själv har publicerat, med källa och datum.
  En ny värd som kör samma system (Vitec Arena) läggs till med en post här.
- `.github/workflows/hamta.yml` kör hämtaren två gånger om dagen, sparar `data/annonser.json` om något har ändrats och publicerar sajten.

**Sajten**

- `src/App.jsx` är startsidan (React), `src/hem.js` datalagret och bedömningen ("du kvalar in", "utan kö", "kräver kötid", "utom räckhåll"),
  `src/skatt.mjs` räknar lön efter skatt ur Skatteverkets tabell 32 för 2026 och `src/ram.jsx` är sidhuvud och sidfot.
- `src/sidor.jsx` är undersidorna: hyresvärdarna och deras krav, guiderna och Om Lediq. De byggs till ren HTML utan skript.
- `src/sajt.mjs` har det som behövs på flera ställen: namnet, adressen, robotens namn, accentfärgen och kontaktadressen
  som visas på Om Lediq, dit hämtaren pekar. Är kontaktadressen tom påminner bygget om det.
- `src/styles.css` är utseendet och `src/stad.js` ritar staden på startsidan.
- `public/` – ikoner, delningsbild, manifest, 404-sida och stadsbilderna. Kopieras rakt in i sajten.
- `brand/` – loggan ("Lediq." i Inter Tight ExtraBold med en salviagrön punkt) och app-ikonen "Le." som SVG och i 1024 px, plus skripten som ritar dem.
  Det salviagröna (`ACC` i `src/sajt.mjs`, `--acc` i stilmallen) är sajtens enda accentfärg och märker det som är ledigt och det du kan få.
  Kör `python3 brand/make_assets.py` och `python3 brand/og.py` efter en ändring i namnet, adressen eller färgen.

**Bilderna**

- Staden på startsidan är en tuschteckning av Helsingborg som får fotots färger där det finns en ledig lägenhet, och som rör sig långsamt i djupled.
  Den ritas med WebGL i `src/stad.js`. Utan WebGL, eller med datasparläge på, visas teckningen som stillbild.
  - Nålarnas lägen står i `PINS` i `src/App.jsx`, som andelar av stadsbilden. En nål visas bara när det finns något ledigt i stadsdelen.
  - Teckningen (`stad-linje`), fotot (`stad-foto`) och djupkartan (`stad-djup`) tas fram ur samma flygfoto av `brand/stad.py`.
    Skriptet behöver PyTorch, ONNX Runtime och två öppna modeller som inte ligger i repot; vilka står överst i filen. Fotots id finns i `brand/foton.json`.
- Varje annons får en tecknad kvartersbild med huset utmärkt. Den visas som lägesbild i annonsen, och i stället för foto där
  värden inte har sagt ja till bilder eller bilden inte går att ladda. Den ritas av `scripts/karta.mjs` vid bygget.
  - Kartdatan ligger i `data/karta.json` och kommer från OpenStreetMap (© OpenStreetMap-bidragsgivare, ODbL).
    Den packas av `scripts/kartdata.py` ur rådata hämtad med Overpass, och behöver bara göras om när staden har byggts om.

**Övrigt**

- Varje annons har en egen länk, till exempel `lediq.se/#annons-hbg-1261-01-0084`, som öppnar annonsvyn direkt.
- `build.mjs` bygger `site/` (det som publiceras) och `dist/index.html` (startsidan som en enda fil).

Startsidan renderas färdigt vid bygget, så innehållet syns direkt. Typsnitten laddas efteråt.
Skriptet ligger i själva sidan, sist i den, och inte i en egen fil. GitHub Pages mellanlagrar sidan i tio minuter eller mer
efter en publicering, och varje publicering ersätter alla filer. En mellanlagrad sida som pekar på en egen skriptfil
kan därför peka på en fil som inte längre finns, och då står sidan stilla utan rörelse, sökning och annonsvy.

## Publicering

Varje push till `main` bygger sajten och publicerar den på GitHub Pages via `.github/workflows/deploy.yml`.
Hämtningen publicerar också, två gånger om dagen. Domänen lediq.se är registrerad hos One och pekar hit via A-, AAAA- och CNAME-poster.
Vilken domän sajten svarar på ställs in i repots inställningar på GitHub (Settings, Pages, Custom domain), inte i koden.

## Bygga lokalt

```
npm ci
node scripts/hamta.mjs        # valfritt: läs värdarnas listor på nytt
npm run build
```
