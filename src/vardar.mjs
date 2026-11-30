// Hyresvärdarna som sajten hämtar lediga lägenheter från, och kraven de själva har publicerat.
// Allt här kommer från värdens egen sida: `kalla` är sidan och `kollad` dagen vi senast läste den.
// Filen används av hämtaren (scripts/hamta.mjs), av sajten och av sidorna om värdarna.
// `bilder` är bara true för värdar som uttryckligen har sagt ja till att vi visar deras bilder. Sätt den till false så försvinner de.

export const VARDAR = [
  {
    id: "helsingborgshem", kod: "hbg", namn: "Helsingborgshem", typ: "Kommunalt bostadsbolag",
    host: "https://helsingborgshem.se", system: "arena",
    bilder: true,   // värden har sagt ja till att vi visar annonsens bild (besked 30 november 2026)
    ledigt: "https://helsingborgshem.se/ledigt/lagenhet",
    registrera: "https://helsingborgshem.se/mina-sidor/registrering-sokande",
    kalla: "https://helsingborgshem.se/artikel/sa-soker-du-bostad", kollad: "2026-11-30",
    // Inkomst efter skatt: två gånger hyran under 10 000 kr, annars hyran plus 10 000 kr.
    bas: "netto", krav: (hyra) => (hyra < 10000 ? 2 * hyra : hyra + 10000),
    kravText: "Efter skatt: minst 2 × hyran om hyran är under 10 000 kr, annars hyran plus 10 000 kr",
    urval: "ko", urvalText: "Flest köpoäng bland dem som klarar kraven",
    ko: "köpoäng",
    ovrigt: "Högst 2 betalningsanmärkningar senaste året och högst 20 000 kr i skuld hos Kronofogden",
  },
  {
    id: "heimstaden", kod: "hei", namn: "Heimstaden", typ: "Privat fastighetsbolag",
    host: "https://mitt.heimstaden.com", system: "arena",
    bilder: true,   // värden har sagt ja till att vi visar annonsens bild (besked 30 november 2026)
    ledigt: "https://mitt.heimstaden.com/ledigt/lagenhet",
    registrera: "https://mitt.heimstaden.com/mina-sidor/registreringstyp",
    kalla: "https://heimstaden.com/se/blanketter/uthyrningspolicy/", kollad: "2026-11-30",
    bas: "brutto", krav: (hyra) => 3 * hyra, cirka: true,
    kravText: "Före skatt: årsinkomsten bör vara ungefär 3 × årshyran",
    urval: "reg", urvalText: "Registreringsdatum väger tyngst, men annat kan spela in",
    ko: "registreringstid",
    ovrigt: "Inga betalningsanmärkningar eller skulder",
  },
  {
    id: "brinova", kod: "bri", namn: "Brinova", typ: "Privat fastighetsbolag",
    host: "https://marknad.brinova.se", system: "arena",
    bilder: true,   // värden har sagt ja till att vi visar annonsens bild (besked 30 november 2026)
    ledigt: "https://www.brinova.se/lagenheter/",
    registrera: "https://marknad.brinova.se/mina-sidor/logga-in",
    kalla: "https://www.brinova.se/uthyrningspolicy/", kollad: "2026-11-30",
    bas: "brutto", krav: (hyra) => 3 * hyra, cirka: true,
    kravText: "Före skatt: hyran bör vara högst en tredjedel av inkomsten",
    urval: "urval", urvalText: "Brinova väljer bland dem som klarar kraven. Policyn säger inte hur",
    ko: null,
    ovrigt: "Kreditupplysning tas, och du får inte ha obetalda hyresskulder",
  },
  {
    id: "jefast", kod: "jef", namn: "Jefast", typ: "Privat fastighetsbolag",
    host: "https://www.jefast.se", system: "arena",
    bilder: true,   // värden har sagt ja till att vi visar annonsens bild (besked 30 november 2026)
    ledigt: "https://www.jefast.se/ledigt/bostad",
    registrera: "https://www.jefast.se/mina-sidor/registrering-sokande",
    kalla: "https://www.jefast.se/artikel/uthyrningspolicy", kollad: "2026-11-30",
    bas: "brutto", krav: (hyra) => 3 * hyra,
    kravText: "Fast anställning och en månadsinkomst på minst 3 × hyran",
    urval: "ko", urvalText: "Flest ködagar bland dem som klarar kraven",
    ko: "ködagar",
    forbehall: "Kräver fast anställning",
    ovrigt: "Fast anställning. Inga betalningsanmärkningar eller skulder",
  },
];

export const VARD = Object.fromEntries(VARDAR.map((v) => [v.id, v]));
