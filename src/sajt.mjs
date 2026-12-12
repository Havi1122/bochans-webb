// Uppgifter om sajten som behövs på flera ställen: namnet, adressen, robotens namn, accentfärgen och kontaktadressen.
// Byter du något här följer sajten, hämtaren och bygget med. Loggan, ikonerna och delningsbilden ritas om med
//   python3 brand/make_assets.py && python3 brand/og.py
// (de läser namnet, adressen och färgen härifrån).
export const NAMN = "Lediq";
export const IKON = "Le";              // bokstäverna i appikonen, följda av punkten
export const DOMAN = "lediq.se";
export const SAJT = "https://" + DOMAN;

// Hämtaren presenterar sig med det här namnet hos hyresvärdarna. TIDIGARE är namn den har haft förut:
// en regel i en värds robots.txt som är skriven för ett gammalt namn gäller fortfarande.
export const ROBOT = "LediqBot";
export const ROBOT_TIDIGARE = ["BochansBot"];

// Accentfärgen (--acc i src/styles.css) och dess mörkare ton (--acc2, väggarna på annonsens hus i kvartersteckningen).
export const ACC = "#B5D6BC";
export const ACC2 = "#7FA88A";

// KONTAKT är adressen som hyresvärdar och besökare når oss på. Den står på sidan Om Lediq, dit hämtarens User-Agent pekar.
// Är den tom skriver sidan att adressen läggs upp inom kort, och bygget påminner om det. Fyll i den så snart den finns.
export const KONTAKT = "";

// BOLAG är företaget som driver Lediq, med organisationsnummer, till exempel "Lediq AB (559000-0000)". Det står i
// integritetspolicyn som personuppgiftsansvarig för bevakningen. Är den tom står det att uppgiften läggs upp inom kort.
export const BOLAG = "";

