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

**Funktionerna i listan och annonsen**

- Sparade lägenheter, profilen (inkomst och kötid) och vilka annonser som fanns vid förra besöket ligger i besökarens webbläsare
  (`lediq-sparade`, `lediq-profil`, `lediq-sett`). Inget av det skickas till oss.
- Filtren står i adressen (`/?omrade=Söder&rum=2&har=hiss&vy=karta`), så att en sökning går att dela och länka till.
- Annonsvyn har bildspel (värdens foto, kvartersteckningen och en väg vidare till värdens alla bilder), bläddring med pilarna,
  nedräkning och kalenderpåminnelse för sista dagen, hyran per m² jämförd med medianen, avstånd och liknande lediga.
- Avstånden (Knutpunkten, närmaste station, havet och grönområde, fågelvägen) räknas vid bygget av `lage()` i `scripts/karta.mjs`
  och skrivs till `dist/lage.json`, som sajten läser in.
- Kartvyn är `src/karta.js` (Leaflet), byggd till `site/karta.js` och laddad först när någon väljer kartan.
  Kartan ritas i tusch ur samma OpenStreetMap-data som kvartersbilderna, uppdelad i rutor av `scripts/kartrutor.mjs`.

**Sidorna**

- `/lagenhet/<id>/` – en sida per ledig lägenhet, med värdens bild som delningsbild och strukturerad data för sökmotorer.
  När annonsen försvinner svarar 404-sidan att lägenheten inte är ledig längre.
- `/omraden/` och `/omraden/<område>/` – lediga per område. Områden vi har sett sparas i `data/annonser.json` (`omraden`),
  så att sidorna finns kvar även när inget är ledigt där.
- `/hyresmarknaden/` – hyror, storlekar och vad olika löner räcker till, räknat på det som är ledigt just nu.
- `/integritet/` – vad som sparas och var. Fyll i `BOLAG` och `KONTAKT` i `src/sajt.mjs` före lanseringen.

**Bevakningen**

Mejl när en ny lägenhet matchar det någon söker. Delarna:

- Formuläret på startsidan skickar till funktionen `supabase/functions/bevakning`, som sparar bevakningen obekräftad och
  mejlar en bekräftelselänk. Länken går till `/bevakning/bekrafta/`, och varje mejl har en länk till `/bevakning/avsluta/`.
- Tabellerna står i `supabase/schema.sql`. Bara funktionen och utskicket kommer åt dem.
- Utskicket är `scripts/bevaka.mjs`. Det körs efter varje hämtning och publicering (jobbet `bevaka` i `hamta.yml`),
  med samma matchning och bedömning som listan, och mejlar bara om lägenheter som bevakningen inte redan har fått.
- Mejlen skickas via Resend från `bevakning@lediq.se`.

Så slås den på (en gång):

1. Skapa ett projekt hos [Supabase](https://supabase.com) i regionen Stockholm (eu-north-1). Notera projektets Reference ID
   (Project Settings, General) och service role-nyckeln (Project Settings, API Keys). Skapa en Access Token under Account, Access Tokens.
2. Skapa ett konto hos [Resend](https://resend.com), lägg till domänen lediq.se och lägg in DNS-posterna Resend visar hos One.
   Skapa en API-nyckel.
3. I repot på GitHub, Settings, Secrets and variables, Actions: lägg till hemligheterna `SUPABASE_ACCESS_TOKEN`,
   `SUPABASE_SERVICE_ROLE_KEY` och `RESEND_API_KEY`.
4. Kör arbetsflödet "Sätt upp bevakningen" (Actions) med projektets Reference ID. Det skapar tabellerna och lägger upp funktionen.
5. Lägg till variabeln `SUPABASE_PROJECT_REF` med samma Reference ID. Vid nästa publicering byts "öppnar snart" mot formuläret.

Utan `SUPABASE_PROJECT_REF` visar sajten att bevakningen öppnar snart, och utskicket hoppas över.

**Återställa till versionen före lanseringen**

Sajten som den såg ut innan kartvyn, bevakningen och de nya sidorna lades ut (13 december 2026) finns sparad i grenen
`kopia-fore-lansering`. Säkraste sättet tillbaka är att lägga tillbaka allt utom mappen `data` som en ny version. Då blir
annonserna som har hämtats sedan dess kvar, och det spelar ingen roll att nya annonser har hämtats mellan ändringarna:

    git fetch origin
    git checkout main
    git pull
    git restore --source=origin/kopia-fore-lansering --staged --worktree -- . ':(exclude)data'
    git commit -m "Tillbaka till versionen före lanseringen"
    git push origin main

Filer som har tillkommit sedan dess tas bort, och resten blir som i kopian. Publiceringen startar av sig själv när main
ändras.

**Övrigt**

- Varje annons har en egen länk, till exempel `lediq.se/#annons-hbg-1261-01-0084`, som öppnar annonsvyn direkt.
  Delningsknappen ger i stället adressen till lägenhetens egen sida, `lediq.se/lagenhet/hbg-1261-01-0084/`.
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
