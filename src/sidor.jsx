// Undersidorna: hyresvärdarna och deras krav, guiderna och sidan om Lediq.
// Sidorna byggs till ren HTML (se build.mjs). Fakta om värdarna kommer från deras egna sidor, se `kalla` i src/vardar.mjs.
import React from "react";
import { Header, Footer } from "./ram.jsx";
import { VARDAR, VARD } from "./vardar.mjs";
import { aktuella, BYGGD, KOLLAD, tid, kr, datum, rank, judge, canGet, fotoUrl, avst, median, medianer, jamfor, liknande, slug, norm, OMRADEN_KANDA, RUMNAMN, rumKlass } from "./hem.js";
import { netto } from "./skatt.mjs";
import { KONTAKT, BOLAG, ROBOT, ROBOT_TIDIGARE, SAJT, NAMN } from "./sajt.mjs";

const NU = aktuella(BYGGD);
const hos = (id) => NU.filter((h) => h.vard === id);
const LAST = tid(KOLLAD);
const lista = (a) => a.join(", ").replace(/, ([^,]*)$/, " och $1");
const antal = (n, en, flera) => `${n} ${n === 1 ? en : flera}`;
const MAN = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const helDag = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MAN[m - 1]} ${y}`; };
// Lönen före skatt som ger en viss lön efter skatt, avrundad uppåt till närmaste hundralapp.
const brutto = (efter) => { let lo = 5000, hi = 200000; while (hi - lo > 50) { const mid = (lo + hi) / 2; if (netto(mid) < efter) lo = mid; else hi = mid; } return Math.ceil(hi / 100) * 100; };

function Sida({ here, stig = [], h1, ingress, children }) {
  return (
    <>
      <Header hem="/" here={here} />
      <main className="doc" id="innehall">
        <div className="doc-in">
          <nav className="stig" aria-label="Du är här">
            <a href="/">Start</a>
            {stig.map(([t, href]) => <React.Fragment key={t}><span aria-hidden="true">/</span>{href ? <a href={href}>{t}</a> : <span aria-current="page">{t}</span>}</React.Fragment>)}
          </nav>
          <h1>{h1}</h1>
          {ingress && <p className="doc-lead">{ingress}</p>}
          {children}
        </div>
      </main>
      <Footer hem="/" />
    </>
  );
}

const Kalla = ({ v }) => (
  <p className="kalla">Källa: <a href={v.kalla} rel="noopener">{v.namn}s egen sida</a>, läst {helDag(v.kollad)}. Reglerna kan ändras, och det är värdens egen text som gäller.</p>
);

function Lediga({ list, visaVard = false }) {
  if (!list.length) return <p className="tomt">Inget ledigt just nu. Listan lästes senast {LAST}.</p>;
  return (
    <>
      <ul className="lediga">
        {list.map((h) => (
          <li key={h.id}>
            <a className="led-t" href={`/lagenhet/${h.id}/`}>{h.title}</a>
            <span className="led-m">{h.area} · {h.rooms} rum · {h.m2} m²{visaVard ? " · " + h.host : ""}</span>
            <span className="led-p"><b>{kr(h.rent)}</b> · Inflytt {h.move}{h.sista ? " · Sista dag " + datum(h.sista) : ""}</span>
            {h.kind === "snabb" && <span className="tagg">Snabbspår</span>}
            {h.student && <span className="tagg">Student</span>}
          </li>
        ))}
      </ul>
      <p className="kalla">Lästes från värdens sida {LAST}. Klicka på en adress för att se vad som krävs och komma vidare till värdens annons.</p>
    </>
  );
}

const HYROR = [6000, 8000, 10000, 12000, 15000];
// Vad varje värd kräver vid några vanliga hyror.
function KravTabell({ v }) {
  return (
    <div className="tabell">
      <table>
        <thead><tr><th scope="col">Hyra per månad</th><th scope="col">{v.bas === "netto" ? "Inkomst efter skatt" : "Inkomst före skatt"}</th>{v.bas === "netto" && <th scope="col">Ungefär i lön före skatt</th>}</tr></thead>
        <tbody>
          {HYROR.map((hyra) => (
            <tr key={hyra}><th scope="row">{kr(hyra)}</th><td>{v.cirka ? "ca " : ""}{kr(v.krav(hyra))}</td>{v.bas === "netto" && <td>{kr(brutto(v.krav(hyra)))}</td>}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Skattnot = () => (
  <p className="kalla">Lönen före skatt är räknad med Skatteverkets skattetabell 32 för 2026, som gäller i Helsingborg för den som inte betalar kyrkoavgift. Har du bidrag blir kravet på lönen lägre.</p>
);

/* ---------- värdarna ---------- */
const VARDTEXT = {
  helsingborgshem: {
    ingress: "Helsingborgshem är stadens kommunala bostadsbolag och den största hyresvärden i Helsingborg, med omkring 12 000 lägenheter. De flesta hyrs ut efter köpoäng. Resten går via Snabbspåret, där kötiden inte spelar någon roll.",
    urval: (
      <>
        <p>Huvudregeln är enkel: lägenheten går till den som har flest köpoäng bland dem som anmält intresse och klarar kraven. Du kan registrera dig från 16 års ålder, och poängen börjar räknas då.</p>
        <ul>
          <li>Förnya registreringen minst en gång var tolfte månad. Annars förlorar du poängen.</li>
          <li>En ledig lägenhet ligger ute i minst fyra dagar.</li>
          <li>Inkomstunderlaget ska vara uppladdat senast sista anmälningsdagen. Saknas det tas anmälan bort.</li>
          <li>De som har flest poäng och klarar kraven bjuds in till visning, på plats eller digitalt.</li>
        </ul>
        <h3>Undantagen från kön</h3>
        <ul>
          <li><b>Snabbspåret.</b> Lägenheter som inte blev uthyrda i den vanliga ordningen hyrs ut löpande, utan hänsyn till köpoäng. <a href="/guider/snabbsparet/">Så fungerar Snabbspåret</a></li>
          <li><b>Max25.</b> Upp till 20 procent av de lediga ettorna och tvåorna varje år är reserverade för dig som är 18 till 25 år.</li>
          <li><b>Studentlägenheter</b> bokas direkt, först till kvarn, med förtur för den som är antagen till en högskola i Helsingborg.</li>
          <li><b>Seniorlägenheter</b> kan ha en lägsta ålder, till exempel 55 år. Det står i annonsen.</li>
        </ul>
      </>
    ),
    inkomst: (
      <>
        <p>Helsingborgshem räknar på inkomsten <b>efter</b> skatt, och bidrag räknas med. Det skiljer dem från de privata värdarna, som räknar före skatt.</p>
        <ul>
          <li>Hyra under 10 000 kronor: du ska ha minst två gånger hyran kvar efter skatt.</li>
          <li>Hyra över 10 000 kronor: du ska ha minst 10 000 kronor mer än hyran kvar efter skatt.</li>
          <li>Söker ni två räknas er gemensamma inkomst. Den medsökande ska vara din partner. Vänner, syskon och barn räknas inte.</li>
          <li>Som inkomst räknas lön, pension, kapitalinkomster, försäkringsersättningar och bidrag som bostadsbidrag, studiemedel, barnbidrag, underhållsstöd och sjukpenning.</li>
          <li>Försörjningsstöd och etableringsersättning godtas bara i vissa fall, för den som redan är hyresgäst.</li>
          <li>Sparpengar kan väga upp en låg inkomst, om du har minst tre årshyror på banken.</li>
        </ul>
      </>
    ),
    ovrigt: [
      "Du ska ha fyllt 18 år för att få kontrakt.",
      "Du ska själv bo i lägenheten och vara folkbokförd där.",
      "Du ska ha en hemförsäkring.",
      "Högst två betalningsanmärkningar de senaste tolv månaderna.",
      "Högst 20 000 kronor i skuld hos Kronofogden, och inga skulder till Helsingborgshem eller någon annan hyresvärd.",
      "Inga dåliga boendereferenser, till exempel störningar eller otillåten andrahandsuthyrning.",
    ],
    veta: [
      "Tackar du ja och blir erbjuden kontraktet nollställs dina köpoäng, dina andra anmälningar tas bort och du kan inte söka nytt på sex månader.",
      "Tackar du nej eller låter bli att svara sex gånger på ett halvår spärras du från att söka i sex månader.",
      "Poängen nollställs också om du skriver ett tillsvidarekontrakt via Snabbspåret.",
      "Inkomstunderlaget du laddar upp gäller i sex månader.",
    ],
  },
  heimstaden: {
    ingress: "Heimstaden är ett privat bostadsbolag som hyr ut i många svenska städer. De har ingen kö med poäng. I stället väger dagen du registrerade dig tyngst, och inkomsten prövas mot en riktlinje på ungefär tre gånger hyran.",
    urval: (
      <>
        <p>Heimstaden går i första hand efter registreringsdatum: den som registrerade sig tidigast och klarar kraven står först. Datumet är vägledande och inte en absolut regel. Annat kan också spela in, till exempel att du kan flytta in snabbt.</p>
        <ul>
          <li>Du kan registrera dig från 16 års ålder, men måste ha fyllt 18 för att få kontrakt.</li>
          <li>Logga in minst var 180:e dag. Annars raderas kontot, och registreringstiden med det.</li>
          <li>Registreringstiden är personlig och går inte att föra över till någon annan.</li>
          <li>I hus som byggts med statligt investeringsstöd gäller registreringsdatumet strikt.</li>
        </ul>
      </>
    ),
    inkomst: (
      <>
        <p>Riktlinjen är att årsinkomsten <b>före</b> skatt bör vara ungefär tre gånger årshyran, och eventuellt bostadsbidrag räknas med. Det är en riktlinje och inget skarpt streck: Heimstaden gör också en boendekalkyl för hushållet.</p>
        <ul>
          <li>Som inkomst godtas lön, inkomst från eget företag, studiemedel från CSN, ålderspension, sjukersättning, aktivitetsersättning, etableringsersättning, aktivitetsstöd, a-kassa och försörjningsstöd som kommunen har beviljat.</li>
          <li>I hus med investeringsstöd räcker det att inkomsten efter skatt överstiger hyran med minst Kronofogdens normalbelopp.</li>
        </ul>
      </>
    ),
    ovrigt: [
      "Kreditupplysning tas innan du får ett erbjudande.",
      "Inga betalningsanmärkningar och inga skulder.",
      "Goda referenser från tidigare boende.",
      "Högst två personer per sovrum.",
    ],
    veta: [
      "När du har fått en lägenhet stängs sökkontot och registreringstiden börjar om från noll.",
      "Missar du tre bokade visningar utan giltigt skäl, eller uteblir från kontraktsskrivningen, kan kontot spärras i sex månader.",
      "Har du tackat nej efter fem visningar på ett år kan andra sökande gå före.",
      "Bor du redan hos Heimstaden måste du ha bott minst ett år i lägenheten innan du kan söka en ny.",
    ],
  },
  brinova: {
    ingress: "Brinova är ett fastighetsbolag med huvudkontor i Helsingborg och lägenheter i flera städer i södra Sverige. Deras policy nämner ingen poängkö. Du anmäler intresse på varje lägenhet, och Brinova väljer bland dem som klarar grundkraven.",
    urval: (
      <>
        <p>Brinovas uthyrningspolicy beskriver vilka krav du ska klara, men inte hur de väljer mellan flera sökande som alla gör det. Vi vet alltså inte om tiden du har varit registrerad spelar in. Det som går att påverka är att anmäla intresse tidigt och ha underlagen i ordning.</p>
        <ul>
          <li>Intresseanmälan gör du inloggad på Brinovas Mina sidor.</li>
          <li>Varje annons har en sista dag. Den står i listan här nedanför och i annonsen.</li>
        </ul>
      </>
    ),
    inkomst: (
      <>
        <p>Hyran bör vara högst en tredjedel av din inkomst <b>före</b> skatt, och du ska kunna visa inkomsten med underlag. Brinova räknar brett på vad som är inkomst.</p>
        <ul>
          <li>Som inkomst räknas lön, studiemedel, a-kassa, kapitalinkomster och pension, och även försörjningsstöd, bostadsbidrag och bostadstillägg.</li>
        </ul>
      </>
    ),
    ovrigt: [
      "Du ska ha fyllt 18 år.",
      "Kreditupplysning tas innan kontraktet skrivs.",
      "Inga obetalda hyresskulder.",
      "Referenser från tidigare boende, högst två år gamla.",
      "Högst två personer per sovrum.",
      "Du ska själv bo i lägenheten, vara folkbokförd där och ha hemförsäkring.",
    ],
    veta: [
      "Grundkraven gäller alla Brinovas orter utom Landskrona, som har egna regler.",
      "Bor du redan hos Brinova och vill byta ska hyran vara betald i tid, lägenheten besiktigas och eventuella skulder från besiktningen vara betalda innan nytt avtal skrivs.",
    ],
  },
  jefast: {
    ingress: "Jefast är ett privat fastighetsbolag med kontor i centrala Helsingborg och lägenheter i och runt stadskärnan. De har en egen kö där dagarna räknas, och det hårdaste inkomstkravet av de fyra: fast anställning och tre gånger hyran.",
    urval: (
      <>
        <p>Bland dem som klarar grundkraven är det de med flest ködagar som erbjuds visning. Urvalet görs automatiskt, så det hjälper inte att ringa eller mejla.</p>
        <ul>
          <li>Du måste vara registrerad på Jefasts Mina sidor för att kunna anmäla intresse.</li>
          <li>Annonserna ligger ute i ungefär en vecka.</li>
          <li>Erbjudande om visning kommer via Mina sidor.</li>
          <li>Du kan lägga in en bevakning och få mejl när något som passar dig blir ledigt.</li>
        </ul>
      </>
    ),
    inkomst: (
      <>
        <p>Jefast kräver fast anställning och en månadsinkomst på minst tre gånger hyran. Inkomsten visar du med anställningsavtal och lönespecifikationer för de tre senaste månaderna.</p>
        <ul>
          <li>Har du en tidsbegränsad anställning, eller lever på studiemedel, behöver du en borgensman.</li>
        </ul>
      </>
    ),
    ovrigt: [
      "Du ska ha fyllt 18 år och ha svenskt personnummer.",
      "Inga betalningsanmärkningar och inga skulder.",
    ],
    veta: [
      "Varje lägenhet bedöms för sig.",
      "Bor du redan hos Jefast måste du ha bott minst tolv månader i din lägenhet innan du kan söka en annan.",
    ],
  },
};

function VardSida({ v }) {
  const t = VARDTEXT[v.id];
  const led = hos(v.id);
  const snabb = led.filter((h) => h.kind === "snabb").length;
  return (
    <Sida here="vardar" stig={[["Hyresvärdar", "/hyresvardar/"], [v.namn]]} h1={`Hyra lägenhet hos ${v.namn}`} ingress={t.ingress}>
      <dl className="fakta">
        <div><dt>Lediga just nu</dt><dd className={led.length ? "acc-dot" : undefined}>{led.length}{snabb ? `, varav ${snabb} utan kö` : ""}</dd></div>
        <div><dt>Så väljs hyresgästen</dt><dd>{v.urvalText}</dd></div>
        <div><dt>Inkomstkrav</dt><dd>{v.kravText}</dd></div>
      </dl>
      <p className="knappar">
        <a className="btn btn-ink" href={v.ledigt} rel="noopener">Lediga hos {v.namn}</a>
        <a className="btn btn-line" href={v.registrera} rel="noopener">Registrera dig</a>
      </p>

      <h2 id="lediga">Lediga lägenheter hos {v.namn} i Helsingborg</h2>
      <Lediga list={led} />

      <h2 id="urval">Så väljs hyresgästen</h2>
      {t.urval}

      <h2 id="inkomst">Inkomstkrav</h2>
      {t.inkomst}
      <KravTabell v={v} />
      {v.bas === "netto" && <Skattnot />}

      <h2 id="ovrigt">Övriga krav</h2>
      <ul>{t.ovrigt.map((x) => <li key={x}>{x}</li>)}</ul>

      <h2 id="veta">Bra att veta</h2>
      <ul>{t.veta.map((x) => <li key={x}>{x}</li>)}</ul>

      <Kalla v={v} />
      <p className="mer">Jämför med de andra: <a href="/hyresvardar/">alla värdar</a> · <a href="/guider/inkomstkrav/">inkomstkraven sida vid sida</a></p>
    </Sida>
  );
}

function VardIndex() {
  return (
    <Sida here="vardar" stig={[["Hyresvärdar"]]} h1="Hyresvärdar i Helsingborg"
      ingress="Varje värd har sina egna regler för kö, inkomst och urval, och de skiljer sig mer än man tror. Här är de fyra vi hämtar annonser från, och vad som krävs hos var och en.">
      <ul className="vardar">
        {VARDAR.map((v) => {
          const led = hos(v.id), snabb = led.filter((h) => h.kind === "snabb").length;
          return (
            <li key={v.id}>
              <h2><a href={`/hyresvardar/${v.id}/`}>{v.namn}</a></h2>
              <p className="vard-typ">{v.typ}</p>
              <dl>
                <div><dt>Lediga just nu</dt><dd className={led.length ? "acc-dot" : undefined}>{led.length}{snabb ? `, varav ${snabb} utan kö` : ""}</dd></div>
                <div><dt>Urval</dt><dd>{v.urvalText}</dd></div>
                <div><dt>Inkomst</dt><dd>{v.kravText}</dd></div>
              </dl>
              <a className="pil" href={`/hyresvardar/${v.id}/`}>Regler och lediga lägenheter</a>
            </li>
          );
        })}
      </ul>
      <p className="kalla">Antalet lediga lästes från värdarnas sidor {LAST}.</p>

      <h2>Det viktigaste att veta</h2>
      <ul>
        <li><b>Kötid är inte samma sak överallt.</b> Helsingborgshem har köpoäng och Jefast ködagar. Heimstaden går efter dagen du registrerade dig. Brinova säger inte hur de väljer. Tiden hos en värd gäller aldrig hos en annan, så registrera dig hos alla du kan tänka dig att bo hos.</li>
        <li><b>Inkomsten räknas på olika sätt.</b> Helsingborgshem räknar efter skatt och tar med bidrag. De privata räknar före skatt, runt tre gånger hyran. <a href="/guider/inkomstkrav/">Se kraven sida vid sida</a></li>
        <li><b>Det finns lägenheter utan kö.</b> Hos Helsingborgshem ligger just nu {hos("helsingborgshem").filter((h) => h.kind === "snabb").length} av {hos("helsingborgshem").length} lediga lägenheter i Snabbspåret, där köpoängen inte räknas. <a href="/guider/snabbsparet/">Så fungerar det</a></li>
      </ul>

      <h2>Fler värdar är på väg</h2>
      <p>Helsingborg har fler hyresvärdar än de här fyra, till exempel Rikshem, Willhem och Balder, och många små som bara annonserar på sin egen sida. Vi lägger till dem en i taget. Saknar du en värd, eller är du värd själv? <a href="/om/#for-hyresvardar">Hör av dig</a></p>
    </Sida>
  );
}

/* ---------- guiderna ---------- */
const GUIDER = [
  { slug: "snabbsparet", t: "Snabbspåret: lägenhet hos Helsingborgshem utan kötid", kort: "En stor del av Helsingborgshems lediga lägenheter hyrs ut utan hänsyn till köpoäng. Så fungerar det, och vad det kostar dig." },
  { slug: "inkomstkrav", t: "Inkomstkrav hos hyresvärdarna i Helsingborg", kort: "Vad du behöver tjäna för att få hyra, värd för värd. Efter skatt hos Helsingborgshem, före skatt hos de privata." },
  { slug: "byta-lagenhet", t: "Byta hyresrätt: så går det till", kort: "Vad lagen kräver för ett byte, varför du aldrig ska betala för ett kontrakt och hur ett byte i flera led fungerar." },
];

function GuideIndex() {
  return (
    <Sida here="guider" stig={[["Guider"]]} h1="Guider för dig som söker hyresrätt i Helsingborg"
      ingress="Korta genomgångar av det som faktiskt avgör om du får lägenheten. Allt bygger på värdarnas egna regler och på lagen, med källan utskriven.">
      <ul className="guider">
        {GUIDER.map((g) => (
          <li key={g.slug}><h2><a href={`/guider/${g.slug}/`}>{g.t}</a></h2><p>{g.kort}</p></li>
        ))}
      </ul>
      <p className="mer">Letar du efter en viss värds regler? <a href="/hyresvardar/">Hyresvärdar i Helsingborg</a></p>
    </Sida>
  );
}

function Snabbsparet() {
  const v = VARD.helsingborgshem;
  const alla = hos(v.id), snabb = alla.filter((h) => h.kind === "snabb");
  return (
    <Sida here="guider" stig={[["Guider", "/guider/"], ["Snabbspåret"]]} h1="Snabbspåret: lägenhet hos Helsingborgshem utan kötid"
      ingress={`De flesta tror att man behöver flera års kötid för att få hyra av Helsingborgshem. Det stämmer inte för alla lägenheter. Just nu ligger ${snabb.length} av deras ${antal(alla.length, "lediga lägenhet", "lediga lägenheter")} i Snabbspåret, där köpoängen inte räknas.`}>
      <h2>Vad Snabbspåret är</h2>
      <p>När en lägenhet har legat ute i den vanliga kön utan att bli uthyrd flyttas den till Snabbspåret. Det kan bero på att de som stod först tackade nej, eller att de inte klarade kraven. Därifrån hyrs den ut löpande, utan hänsyn till köpoäng.</p>
      <ul>
        <li>Du behöver inga köpoäng alls. Alla som klarar kraven har en chans.</li>
        <li>Du gör en intresseanmälan, och Helsingborgshem hör av sig om du blir aktuell.</li>
        <li>Inflyttningen är flexibel. Du kan få tillträde redan månaden före kontraktets startdag, vid månadsskiftet eller mitt i månaden, och betalar hyra från den dag du väljer.</li>
      </ul>

      <h2>Vad det kostar dig</h2>
      <p>Två saker är lätta att missa.</p>
      <ul>
        <li><b>Köpoängen försvinner.</b> Skriver du ett tillsvidarekontrakt via Snabbspåret nollställs dina poäng, precis som när du får en lägenhet genom kön. Har du samlat i många år ska du alltså veta att du vill ha just den här lägenheten.</li>
        <li><b>Kraven är desamma.</b> Det är bara kötiden som inte räknas. Helsingborgshems krav på inkomst och ekonomi gäller som vanligt. <a href="/hyresvardar/helsingborgshem/#inkomst">Se kraven</a></li>
      </ul>

      <h2>Lägenheter i Snabbspåret just nu</h2>
      <Lediga list={snabb} />

      <h2>När Snabbspåret passar</h2>
      <p>Snabbspåret passar dig som behöver en bostad nu och inte har hunnit samla poäng: du som är ny i stan, har separerat eller ska flytta hemifrån. Har du däremot många års kötid och siktar på ett visst område kan det löna sig att vänta och använda poängen där de gör mest nytta.</p>

      <Kalla v={{ ...v, kalla: "https://helsingborgshem.se/artikel/snabbspar" }} />
    </Sida>
  );
}

function Inkomstkrav() {
  const hbg = VARD.helsingborgshem;
  return (
    <Sida here="guider" stig={[["Guider", "/guider/"], ["Inkomstkrav"]]} h1="Inkomstkrav hos hyresvärdarna i Helsingborg"
      ingress="Samma lägenhet kan vara inom räckhåll hos en värd och utom räckhåll hos en annan, för värdarna räknar olika. Här är kraven sida vid sida, hämtade från värdarnas egna sidor.">
      <h2>Kraven i korthet</h2>
      <div className="tabell">
        <table>
          <thead><tr><th scope="col">Värd</th><th scope="col">Krav</th><th scope="col">Räknas på</th></tr></thead>
          <tbody>
            {VARDAR.map((v) => (
              <tr key={v.id}><th scope="row"><a href={`/hyresvardar/${v.id}/`}>{v.namn}</a></th><td>{v.kravText.replace(/^(Efter|Före) skatt: /, "").replace(/^./, (c) => c.toUpperCase())}</td><td>{v.bas === "netto" ? "Inkomst efter skatt, bidrag räknas med" : v.id === "jefast" ? "Månadsinkomst från fast anställning" : "Inkomst före skatt"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Vad du behöver tjäna vid olika hyror</h2>
      <div className="tabell">
        <table>
          <thead><tr><th scope="col">Hyra per månad</th><th scope="col">{hbg.namn}, efter skatt</th><th scope="col">Motsvarar ungefär i lön</th><th scope="col">De privata, före skatt</th></tr></thead>
          <tbody>
            {HYROR.map((hyra) => (
              <tr key={hyra}><th scope="row">{kr(hyra)}</th><td>{kr(hbg.krav(hyra))}</td><td>{kr(brutto(hbg.krav(hyra)))}</td><td>ca {kr(3 * hyra)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <Skattnot />
      <p>Tabellen visar något som inte är självklart: för den som lever på lön är Helsingborgshems krav ofta lägre än de privata värdarnas. Vid en hyra på {kr(8000)} räcker ungefär {kr(brutto(hbg.krav(8000)))} i lön hos Helsingborgshem, medan de privata vill se runt {kr(24000)}.</p>

      <h2>Vad som räknas som inkomst</h2>
      <ul>
        <li><b>Helsingborgshem</b> räknar lön, pension, kapitalinkomster, försäkringsersättningar och bidrag som bostadsbidrag, studiemedel, barnbidrag, underhållsstöd och sjukpenning. Söker du med din partner räknas er gemensamma inkomst.</li>
        <li><b>Heimstaden</b> godtar bland annat lön, studiemedel, pension, sjukersättning, a-kassa och försörjningsstöd som kommunen har beviljat. Tre gånger hyran är en riktlinje, inte en skarp gräns.</li>
        <li><b>Brinova</b> räknar lön, studiemedel, a-kassa, kapitalinkomster och pension, och även försörjningsstöd, bostadsbidrag och bostadstillägg.</li>
        <li><b>Jefast</b> kräver fast anställning. Med tidsbegränsad anställning eller studiemedel behöver du en borgensman.</li>
      </ul>

      <h2>Om inkomsten inte räcker</h2>
      <ul>
        <li><b>Räkna med bidragen.</b> Hos Helsingborgshem räknas bostadsbidrag och barnbidrag som inkomst. Har du rätt till bostadsbidrag kan det vara det som tar dig över gränsen.</li>
        <li><b>Sök tillsammans.</b> Helsingborgshem räknar två partners inkomster ihop.</li>
        <li><b>Sparpengar.</b> Hos Helsingborgshem kan sparkapital på minst tre årshyror väga upp en låg inkomst.</li>
        <li><b>Borgensman.</b> Jefast godtar borgensman för den som har tidsbegränsad anställning eller studiemedel.</li>
        <li><b>Titta på hyran, inte på lägenheten.</b> Kravet följer hyran. En äldre tvåa kan vara inom räckhåll där en nybyggd etta inte är det.</li>
      </ul>

      <h2>Så räknar Lediq</h2>
      <p>När du fyller i din inkomst på startsidan jämför vi den med varje värds krav för varje lägenhet. För Helsingborgshem räknar vi om din lön till lön efter skatt med Skatteverkets tabell för Helsingborg. Bedömningen är en vägledning. Värden gör sin egen prövning, och den kan gå både bättre och sämre än vår.</p>

      <p className="kalla">Källor: {VARDAR.map((v, i) => <React.Fragment key={v.id}>{i ? ", " : ""}<a href={v.kalla} rel="noopener">{v.namn}</a></React.Fragment>)}. Lästa {helDag(hbg.kollad)}. Reglerna kan ändras, och det är värdens egen text som gäller.</p>
    </Sida>
  );
}

function Byta() {
  return (
    <Sida here="guider" stig={[["Guider", "/guider/"], ["Byta hyresrätt"]]} h1="Byta hyresrätt: så går det till"
      ingress="Har du redan ett förstahandskontrakt är ett byte ofta den snabbaste vägen till en annan lägenhet, eftersom du inte behöver någon kötid. Men bytet måste godkännas, och det finns regler som är värda att kunna innan du börjar.">
      <h2>Vad lagen säger</h2>
      <p>Rätten att byta står i hyreslagen, 12 kapitlet 35 § jordabalken. Du får överlåta din hyresrätt för att genom bytet få en annan hyresrätt. Hyresvärden kan godkänna bytet direkt. Säger värden nej kan du ansöka om tillstånd hos hyresnämnden.</p>
      <ul>
        <li><b>Du behöver beaktansvärda skäl.</b> Det kan vara att familjen har blivit större eller mindre, att du har fått arbete på en annan plats eller att hyran har blivit för hög.</li>
        <li><b>Bytet får inte vara till påtaglig olägenhet för värden.</b> I praktiken betyder det att den som tar över ska klara värdens krav på inkomst och skötsamhet.</li>
        <li><b>Ni ska ha bott minst ett år.</b> Har du eller den du byter med bott kortare tid än ett år i lägenheten krävs synnerliga skäl.</li>
        <li><b>Bara hyresrätt mot hyresrätt.</b> Det du får i bytet ska vara en hyresrätt. Det går inte att byta till sig en bostadsrätt eller ett hus den vägen.</li>
        <li><b>Inte i andra hand.</b> Hyr du i andra hand har du ingen hyresrätt att byta med.</li>
      </ul>

      <h2>Betala aldrig för ett kontrakt</h2>
      <p>Det är ett brott att begära eller ta emot pengar för en hyresrätt, och det är ett brott att betala. Straffet för den som tar emot är fängelse i upp till två år, och i grova fall upp till fyra. Finns det skäl att tro att pengar har varit inblandade säger hyresnämnden dessutom nej till bytet. Den som byter utan tillstånd riskerar att bli av med kontraktet.</p>

      <h2>Så går ett byte till</h2>
      <ol>
        <li><b>Hitta någon att byta med.</b> Den andra lägenheten ska passa dig, och din ska passa den andra.</li>
        <li><b>Titta på varandras lägenheter</b> och kom överens om en dag för bytet.</li>
        <li><b>Ansök hos båda hyresvärdarna.</b> Varje värd prövar den som ska flytta in hos dem, ungefär som en ny hyresgäst: inkomst, betalningsanmärkningar och referenser.</li>
        <li><b>Vänta på besked</b> från båda. Räkna med några veckor, och längre om ärendet går till hyresnämnden.</li>
        <li><b>Skriv nya kontrakt och besiktiga.</b> Flytta inte förrän båda värdarna har sagt ja skriftligt.</li>
      </ol>

      <h2>Byten i flera led</h2>
      <p>Ett byte behöver inte vara två lägenheter som byter plats. Tre eller fyra hushåll kan byta i en kedja: A flyttar till B:s lägenhet, B till C:s och C till A:s. Juridiskt är det flera överlåtelser som var och en ska godkännas av sin hyresvärd. Kedjan är inte starkare än sin svagaste länk, så säger en värd nej faller hela bytet. Därför lönar det sig att alla i kedjan klarar sin nya värds krav redan från början.</p>
      <p>Vad som krävs hos värdarna i Helsingborg kan du läsa under <a href="/hyresvardar/">Hyresvärdar</a>. Heimstaden skriver till exempel uttryckligen att den som byter till sig en lägenhet ska klara samma krav på inkomst, skulder och referenser som andra sökande.</p>

      <p className="kalla">Källa: <a href="https://lagen.nu/1970:994#K12P35" rel="noopener">Jordabalken (1970:994)</a>, 12 kap. 35, 42, 65 och 65 b §§, läst {helDag("2026-11-30")}. Texten är en förenklad genomgång och ingen juridisk rådgivning.</p>
    </Sida>
  );
}

/* ---------- om Lediq ---------- */
function Om() {
  return (
    <Sida stig={[["Om Lediq"]]} h1="Om Lediq"
      ingress="Lediq samlar lediga hyresrätter i Helsingborg och visar vilka du har en chans på. Tjänsten är gratis för dig som söker, och du söker alltid lägenheten hos värden själv.">
      <h2 id="hamtning">Så hämtar vi annonserna</h2>
      <p>Annonserna kommer från hyresvärdarnas egna sidor. Två gånger om dagen läser vi listan över lediga lägenheter hos {lista(VARDAR.map((v) => v.namn))}, alltså samma lista som värdens egen sida visar. Senast lästes den {LAST}.</p>
      <ul>
        <li><b>Det vi visar</b> är fakta: adress, antal rum, yta, hyra, inflyttningsdag, sista dag och hur lägenheten hyrs ut. Varje annons länkar till värdens egen annons, och det är där du söker.</li>
        <li><b>Bilderna</b> är värdarnas egna. Från värdar som har sagt ja visar vi annonsens första bild, och den laddas direkt från värdens server. Fler bilder finns i värdens annons.</li>
        <li><b>Det vi inte tar</b> är värdens beskrivande texter. De finns kvar i värdens annons.</li>
        <li><b>När annonsen försvinner hos värden</b> försvinner den hos oss vid nästa läsning.</li>
        <li><b>Roboten heter {ROBOT}.</b> Den läser en sida per värd och tillfälle och följer värdens robots.txt. Fram till den 30 november 2026 hette den {ROBOT_TIDIGARE[0]}.</li>
      </ul>

      <h2 id="bedomning">Så gör vi bedömningen</h2>
      <p>Du fyller i din inkomst och din kötid. Vi jämför med de krav varje värd har publicerat och sätter en av fyra bedömningar på varje lägenhet: du kvalar in, utan kö, kräver kötid eller utom räckhåll. Det är en vägledning. Värden gör sin egen prövning, till exempel med kreditupplysning och referenser, och vet saker om dig som vi inte gör.</p>
      <p>Dina uppgifter sparas bara i din egen webbläsare. De skickas inte till oss. Bilderna i annonserna hämtar din webbläsare från värdens server, på samma sätt som när du besöker värdens egen sida.</p>

      <h2 id="bilderna">Bilderna</h2>
      <p>Fotona kommer från värdarnas annonser och visas med deras tillstånd. Varje annons har också en tecknad bild av kvarteret, med huset utmärkt. Teckningen ritas av öppna kartdata från <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a> (© OpenStreetMap-bidragsgivare, licens ODbL). Husets läge kommer från värdens annons och husens höjd är uppskattad, så se teckningen som en skiss över läget och inte som en ritning.</p>
      {__FLYGKARTA__ ? <p>Kartan som startsidan flyger över är tecknad efter Helsingborgs stads flygfoto från 2020, som staden har släppt som öppna data under licensen <a href="https://creativecommons.org/licenses/by/4.0/deed.sv" rel="noopener">CC BY 4.0</a>. Fotona är bearbetade. De är omritade i tusch, och fotots egna färger visas bara där det finns en ledig lägenhet. Hus som är byggda efter 2020 finns därför inte med på kartan.</p> : null}

      <h2 id="for-hyresvardar">För hyresvärdar</h2>
      <p>Vi visar dina lediga lägenheter med dina krav och skickar den som söker vidare till din egen annons. Det kostar ingenting, och du behåller ditt system och dina regler.</p>
      <ul>
        <li><b>Vill du vara med?</b> Har du lediga lägenheter i Helsingborg lägger vi gärna till dem, även om du bara har ett fåtal.</li>
        <li><b>Stämmer något inte?</b> Säg till, så rättar vi det samma dag.</li>
        <li><b>Vill du inte vara med?</b> Säg till, så tar vi bort dina annonser och slutar läsa din sida.</li>
        <li><b>Vill du visa bilder?</b> Vi använder dem bara om du uttryckligen säger ja.</li>
      </ul>
      {KONTAKT
        ? <p className="kontakt">Skriv till <a href={"mailto:" + KONTAKT}>{KONTAKT}</a>.</p>
        : <p className="kontakt">En mejladress för hyresvärdar läggs upp här inom kort.</p>}

      <h2 id="kontakt">Kontakt</h2>
      <p>Lediq drivs i Helsingborg och hette Bochans när tjänsten startade i november 2026. {KONTAKT ? <>Frågor, rättelser och förslag: <a href={"mailto:" + KONTAKT}>{KONTAKT}</a>.</> : "En mejladress för frågor, rättelser och förslag läggs upp här inom kort."}</p>
    </Sida>
  );
}

/* ---------- en sida per lägenhet ---------- */
// Varje ledig lägenhet får en egen sida med värdens bild som delningsbild, så att en länk i Messenger eller på Facebook
// visar lägenheten. Sidan finns så länge annonsen finns. Därefter svarar 404-sidan att lägenheten inte är ledig längre.
const RANKAD = rank(NU, 24000, 0);
const MED = medianer(NU);
const fotoSet = (h, w, hgt) => `${fotoUrl(h, w, hgt)} ${w}w, ${fotoUrl(h, Math.round(w * 1.75), Math.round(hgt * 1.75))} ${Math.round(w * 1.75)}w`;
const urval = (h) => (h.kind === "snabb" ? "Snabbspår: hyrs ut utan köpoäng, till den som anmäler intresse och klarar kraven" : VARD[h.vard].urvalText);

function LagenhetSida({ h }) {
  const v = VARD[h.vard];
  const need = Math.round(v.krav(h.rent));
  const j = jamfor(h, MED);
  const lik = liknande(h, RANKAD).map((a) => NU.find((x) => x.id === a.id)).filter(Boolean);
  const l = h.lage;
  return (
    <Sida stig={[["Lediga lägenheter", "/#lediga"], [h.area, `/omraden/${slug(h.area)}/`], [h.title]]} h1={h.title}
      ingress={`${h.rooms} rum och ${h.m2} m² i ${h.area}, Helsingborg. Hyresvärd är ${h.host}.`}>
      <figure className="lgh-bild">
        {h.foto
          ? <img src={fotoUrl(h, 960, 640)} srcSet={fotoSet(h, 960, 640)} sizes="(max-width: 800px) 100vw, 760px" width="960" height="640" alt={`Bild från ${h.host}s annons för ${h.title}`} />
          : <img src={`/karta/${h.id}.svg`} width="640" height="427" alt={h.alt} />}
        <figcaption>{h.foto ? `Bild från ${h.host}. Fler bilder och planlösning finns i värdens annons.` : "Teckningen visar kvarteret, med huset i grönt."}</figcaption>
      </figure>
      <dl className="fakta">
        <div><dt>Hyra</dt><dd>{kr(h.rent)} i månaden</dd></div>
        <div><dt>Inflytt</dt><dd>{h.move === "omgående" ? "Omgående" : h.move}</dd></div>
        <div><dt>Sista dag att söka</dt><dd className={h.kvar !== null && h.kvar <= 2 ? "acc-dot" : undefined}>{h.sista ? `${datum(h.sista)}${h.kvar !== null && h.kvar <= 6 ? ` (${h.kvar === 0 ? "i dag" : h.kvar === 1 ? "i morgon" : "om " + h.kvar + " dagar"})` : ""}` : "Anges inte"}</dd></div>
      </dl>
      <p className="knappar">
        <a className="btn btn-ink" href={"/#annons-" + h.id}>Se om du kvalar in</a>
        <a className="btn btn-line" href={h.url} rel="noopener">Sök hos {h.host}</a>
      </p>

      <h2 id="krav">Vad krävs?</h2>
      <ul>
        <li><b>Inkomst:</b> {v.bas === "netto" ? `minst ${kr(need)} i månaden efter skatt. Bidrag räknas med.` : `${v.cirka ? "ungefär " : "minst "}${kr(need)} i månaden före skatt.`}{v.forbehall ? ` ${v.forbehall}.` : ""}</li>
        <li><b>Urval:</b> {urval(h)}.</li>
        <li><b>Övrigt:</b> {v.ovrigt}.</li>
      </ul>
      <p>Fyll i din inkomst och kötid på startsidan, så ser du direkt om du kvalar in på den här och på alla andra lediga. <a href={"/#annons-" + h.id}>Räkna på din chans</a></p>

      {h.feat.length > 0 && <><h2 id="finns">Det här finns</h2><ul>{h.feat.map((f) => <li key={f}>{f}</li>)}</ul></>}

      <h2 id="fakta">Fakta</h2>
      <div className="tabell">
        <table>
          <tbody>
            <tr><th scope="row">Adress</th><td>{h.title}{h.postnr ? `, ${h.postnr}` : ""} {h.ort}</td></tr>
            <tr><th scope="row">Storlek</th><td>{h.rooms} rum, {h.m2} m²</td></tr>
            <tr><th scope="row">Hyra</th><td>{kr(h.rent)} i månaden{h.m2pris ? `, ${kr(h.m2pris)} per m²` : ""}</td></tr>
            {h.van ? <tr><th scope="row">Våning</th><td>{h.van}</td></tr> : null}
            {h.byggar ? <tr><th scope="row">Byggår</th><td>{h.byggar}</td></tr> : null}
            <tr><th scope="row">Hyresvärd</th><td><a href={`/hyresvardar/${v.id}/`}>{v.namn}</a></td></tr>
            <tr><th scope="row">Upplagd</th><td>{datum(h.upplagd)}</td></tr>
          </tbody>
        </table>
      </div>
      {j && <p>Hyran per kvadratmeter är {Math.abs(j.pct) < 3 ? "i nivå med" : `${Math.abs(j.pct)} procent ${j.pct < 0 ? "lägre än" : "högre än"}`} medianen för {j.grupp} som är lediga i Helsingborg just nu ({kr(j.m)} per m²). <a href="/hyresmarknaden/">Hyresmarknaden i siffror</a></p>}

      {l && (
        <>
          <h2 id="laget">Läget</h2>
          <ul>
            <li>{avst(l.knut)} till Knutpunkten</li>
            {l.station[0] !== "Knutpunkten" && <li>{avst(l.station[1])} till {l.station[0]} station</li>}
            {l.hav !== null && <li>{avst(l.hav)} till havet</li>}
            {l.park !== null && <li>{l.park <= 60 ? "Grönområde runt hörnet" : `${avst(l.park)} till närmaste grönområde`}</li>}
          </ul>
          <p className="kalla">Fågelvägen från husets läge i värdens annons. Kartdata © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a>-bidragsgivare.</p>
          {h.foto && <figure className="lgh-bild lgh-karta"><img src={`/karta/${h.id}.svg`} width="640" height="427" alt={h.alt} loading="lazy" /></figure>}
          <p><a href={`/omraden/${slug(h.area)}/`}>Fler lediga i {h.area}</a></p>
        </>
      )}

      {lik.length > 0 && <><h2 id="liknande">Liknande lediga</h2><Lediga list={lik} visaVard /></>}

      <p className="kalla">Fakta{h.foto ? " och bild" : ""} från {h.host}s annons, läst {LAST}. Hela beskrivningen finns hos värden, och det är värdens annons som gäller.</p>
    </Sida>
  );
}
const ldLagenhet = (h) => JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Apartment", "@id": `${SAJT}/lagenhet/${h.id}/#bostad`, name: `${h.title}, ${h.area}`, numberOfRooms: h.rooms,
      floorSize: h.m2 ? { "@type": "QuantitativeValue", value: h.m2, unitCode: "MTK" } : undefined,
      address: { "@type": "PostalAddress", streetAddress: h.title, postalCode: h.postnr || undefined, addressLocality: h.ort, addressCountry: "SE" },
      geo: h.lat ? { "@type": "GeoCoordinates", latitude: h.lat, longitude: h.lng } : undefined,
      image: h.foto ? fotoUrl(h, 1200, 800) : undefined, url: `${SAJT}/lagenhet/${h.id}/` },
    { "@type": "Offer", itemOffered: { "@id": `${SAJT}/lagenhet/${h.id}/#bostad` }, url: h.url, businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
      priceSpecification: { "@type": "UnitPriceSpecification", price: h.rent, priceCurrency: "SEK", unitText: "månad" },
      availabilityStarts: h.inflytt || undefined, validThrough: h.sista || undefined, seller: { "@type": "Organization", name: h.host } },
  ],
});

/* ---------- områdena ---------- */
const OMR = (() => {
  const namn = new Set([...NU.map((h) => h.area), ...Object.keys(OMRADEN_KANDA)]);
  return [...namn].filter((n) => n && norm(n) !== "helsingborg").map((n) => ({ namn: n, slug: slug(n), led: NU.filter((h) => h.area === n), lage: OMRADEN_KANDA[n] || null }))
    .sort((a, b) => b.led.length - a.led.length || a.namn.localeCompare(b.namn, "sv"));
})();
const knutAvst = (o) => {
  const l = o.led.filter((h) => h.lage).map((h) => h.lage.knut);
  if (l.length) return median(l);
  if (!o.lage) return null;
  const m = Math.hypot((o.lage[1] - 12.69468) * 62250, (o.lage[0] - 56.04385) * 110574);
  return m < 1000 ? Math.round(m / 10) * 10 : Math.round(m / 100) * 100;
};

function OmradenIndex() {
  const med = OMR.filter((o) => o.led.length);
  return (
    <Sida stig={[["Områden"]]} h1="Lediga hyresrätter i Helsingborg, område för område"
      ingress={`Just nu finns lediga lägenheter i ${antal(med.length, "område", "områden")}. Här ser du hur många, vad de kostar och hur långt det är till centrum.`}>
      <div className="tabell">
        <table>
          <thead><tr><th scope="col">Område</th><th scope="col">Lediga</th><th scope="col">Från</th><th scope="col">Medianhyra</th><th scope="col">Till Knutpunkten</th></tr></thead>
          <tbody>
            {OMR.map((o) => {
              const k = knutAvst(o);
              return (
                <tr key={o.slug}>
                  <th scope="row"><a href={`/omraden/${o.slug}/`}>{o.namn}</a></th>
                  <td className={o.led.length ? "acc-dot" : undefined}>{o.led.length}</td>
                  <td>{o.led.length ? kr(Math.min(...o.led.map((h) => h.rent))) : "–"}</td>
                  <td>{o.led.length ? kr(Math.round(median(o.led.map((h) => h.rent)))) : "–"}</td>
                  <td>{k ? avst(k) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="kalla">Lästes från värdarnas sidor {LAST}. Avståndet är fågelvägen från husen med lediga lägenheter, eller från områdets mitt när inget är ledigt.</p>
      <p className="mer">Vill du se dem med din chans? <a href="/#lediga">Till listan</a> · <a href="/hyresmarknaden/">Hyresmarknaden i siffror</a></p>
    </Sida>
  );
}

function OmradeSida({ o }) {
  const led = o.led, n = led.length;
  const vardar = VARDAR.map((v) => [v, led.filter((h) => h.vard === v.id).length]).filter(([, c]) => c);
  const k = knutAvst(o);
  const hav = led.filter((h) => h.lage && h.lage.hav !== null).map((h) => h.lage.hav);
  const nara = OMR.filter((x) => x !== o && x.lage && o.lage).map((x) => [x, Math.hypot((x.lage[1] - o.lage[1]) * 62250, (x.lage[0] - o.lage[0]) * 110574)])
    .sort((a, b) => a[1] - b[1]).slice(0, 4).map(([x]) => x);
  const ingress = n
    ? `${antal(n, "ledig lägenhet", "lediga lägenheter")} i ${o.namn} just nu, från ${kr(Math.min(...led.map((h) => h.rent)))} i månaden.${k ? ` Det är ungefär ${avst(k)} fågelvägen till Knutpunkten` : ""}${hav.length ? ` och ${avst(median(hav))} till havet.` : k ? "." : ""}`
    : `Inget är ledigt i ${o.namn} just nu. Vi läser värdarnas sidor två gånger om dagen, så kom gärna tillbaka.`;
  return (
    <Sida stig={[["Områden", "/omraden/"], [o.namn]]} h1={`Lediga hyresrätter i ${o.namn}`} ingress={ingress}>
      {n > 0 && (
        <dl className="fakta">
          <div><dt>Lediga just nu</dt><dd className="acc-dot">{n}</dd></div>
          <div><dt>Medianhyra</dt><dd>{kr(Math.round(median(led.map((h) => h.rent))))}</dd></div>
          <div><dt>Hyresvärdar</dt><dd>{vardar.map(([v, c]) => `${v.namn} (${c})`).join(", ")}</dd></div>
        </dl>
      )}
      <p className="knappar">
        <a className="btn btn-ink" href={`/?omrade=${encodeURIComponent(o.namn)}#lediga`}>Se din chans i {o.namn}</a>
        <a className="btn btn-line" href={`/?omrade=${encodeURIComponent(o.namn)}&vy=karta#lediga`}>Visa på kartan</a>
      </p>
      <h2 id="lediga">Lediga lägenheter i {o.namn}</h2>
      <Lediga list={led} visaVard />
      {nara.length > 0 && <p className="mer">Områden i närheten: {nara.map((x, i) => <React.Fragment key={x.slug}>{i ? " · " : ""}<a href={`/omraden/${x.slug}/`}>{x.namn}</a></React.Fragment>)}</p>}
    </Sida>
  );
}

/* ---------- hyresmarknaden i siffror ---------- */
const LONER = [20000, 25000, 30000, 35000, 40000, 50000];
function Hyresmarknaden() {
  const n = NU.length;
  const per = [1, 2, 3, 4].map((r) => [r, NU.filter((h) => rumKlass(h.rooms) === r)]).filter(([, l]) => l.length);
  const omr = OMR.filter((o) => o.led.length >= 3);
  const snabb = NU.filter((h) => h.kind === "snabb").length;
  const kan = (inc, q) => rank(NU, inc, q).filter((h) => canGet(h.s)).length;
  const inkomst = (inc) => rank(NU, inc, 5).filter((h) => h.s !== "nej").length;
  return (
    <Sida stig={[["Hyresmarknaden"]]} h1="Hyresmarknaden i Helsingborg just nu"
      ingress={`${n} lediga hyresrätter hos ${lista(VARDAR.map((v) => v.namn))}. Medianhyran är ${kr(Math.round(median(NU.map((h) => h.rent))))} i månaden, och ${snabb} av lägenheterna går att få utan kötid. Siffrorna räknas om varje gång vi läser värdarnas sidor.`}>
      <h2 id="storlek">Efter storlek</h2>
      <div className="tabell">
        <table>
          <thead><tr><th scope="col">Storlek</th><th scope="col">Lediga</th><th scope="col">Medianhyra</th><th scope="col">Median­yta</th><th scope="col">Per m²</th><th scope="col">Lägst</th></tr></thead>
          <tbody>
            {per.map(([r, l]) => (
              <tr key={r}><th scope="row">{r === 4 ? "4 rum eller fler" : r + " rum"}</th><td>{l.length}</td><td>{kr(Math.round(median(l.map((h) => h.rent))))}</td>
                <td>{Math.round(median(l.filter((h) => h.m2).map((h) => h.m2)))} m²</td><td>{kr(Math.round(median(l.filter((h) => h.m2pris).map((h) => h.m2pris))))}</td><td>{kr(Math.min(...l.map((h) => h.rent)))}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="lonen">Vad räcker lönen till?</h2>
      <p>Det här är frågan Lediq är byggd för. Tabellen visar hur många av de {n} lediga du klarar inkomstkravet på, och hur många av dem du kan få utan att ha stått i kö. Lön betyder här månadslön före skatt, för en person som söker själv.</p>
      <div className="tabell">
        <table>
          <thead><tr><th scope="col">Lön före skatt</th><th scope="col">Klarar inkomstkravet</th><th scope="col">Varav utan kötid</th></tr></thead>
          <tbody>
            {LONER.map((inc) => <tr key={inc}><th scope="row">{kr(inc)}</th><td>{inkomst(inc)}</td><td>{kan(inc, 0)}</td></tr>)}
          </tbody>
        </table>
      </div>
      <p className="kalla">Utan kötid räknar vi Snabbspåret och de privata värdarna, där du kan registrera dig och söka direkt. Helsingborgshems övriga lägenheter går till den som har flest köpoäng. Bedömningen bygger på värdarnas publicerade krav och är en vägledning. <a href="/guider/inkomstkrav/">Så räknar värdarna inkomst</a></p>

      <h2 id="omraden">Efter område</h2>
      <div className="tabell">
        <table>
          <thead><tr><th scope="col">Område</th><th scope="col">Lediga</th><th scope="col">Medianhyra</th><th scope="col">Per m²</th></tr></thead>
          <tbody>
            {omr.map((o) => <tr key={o.slug}><th scope="row"><a href={`/omraden/${o.slug}/`}>{o.namn}</a></th><td>{o.led.length}</td><td>{kr(Math.round(median(o.led.map((h) => h.rent))))}</td><td>{kr(Math.round(median(o.led.filter((h) => h.m2pris).map((h) => h.m2pris))))}</td></tr>)}
          </tbody>
        </table>
      </div>
      <p className="kalla">Områden med minst tre lediga. <a href="/omraden/">Alla områden</a></p>

      <h2 id="vardar">Efter hyresvärd</h2>
      <div className="tabell">
        <table>
          <thead><tr><th scope="col">Hyresvärd</th><th scope="col">Lediga</th><th scope="col">Utan kötid</th><th scope="col">Medianhyra</th></tr></thead>
          <tbody>
            {VARDAR.map((v) => { const l = hos(v.id); return <tr key={v.id}><th scope="row"><a href={`/hyresvardar/${v.id}/`}>{v.namn}</a></th><td>{l.length}</td><td>{l.filter((h) => h.kind === "snabb").length}</td><td>{l.length ? kr(Math.round(median(l.map((h) => h.rent)))) : "–"}</td></tr>; })}
          </tbody>
        </table>
      </div>
      <p className="kalla">Lästes från värdarnas egna sidor {LAST}. Siffrorna gäller lägenheterna som är lediga just då, inte hela beståndet.</p>
    </Sida>
  );
}

/* ---------- integritet ---------- */
function Integritet() {
  return (
    <Sida stig={[["Integritet"]]} h1="Så hanterar vi dina uppgifter"
      ingress="Kort version: det du fyller i när du letar stannar i din egen webbläsare. Startar du en bevakning sparar vi din mejladress och vad du söker, bara för att kunna mejla dig, och raderar det när du avslutar.">
      <h2 id="ansvarig">Vem som ansvarar</h2>
      <p>{BOLAG ? <>Personuppgiftsansvarig är {BOLAG}.</> : "Uppgifter om företaget som driver Lediq läggs upp här inom kort."} {KONTAKT ? <>Frågor om dina uppgifter skickar du till <a href={"mailto:" + KONTAKT}>{KONTAKT}</a>.</> : null}</p>

      <h2 id="webblasaren">Det som stannar i din webbläsare</h2>
      <ul>
        <li><b>Inkomst och kötid</b> som du fyller i för att se din chans.</li>
        <li><b>Sparade lägenheter</b>, alltså de du har tryckt på hjärtat för.</li>
        <li><b>Vilka annonser som fanns vid ditt förra besök</b>, så att vi kan märka de nya.</li>
      </ul>
      <p>Uppgifterna sparas i webbläsarens lokala lagring på din enhet och skickas aldrig till oss. Du tar bort dem genom att rensa webbplatsdata för lediq.se i webbläsaren. Vi använder inga kakor och ingen besöksstatistik som följer dig.</p>

      <h2 id="bevakning">Bevakningen</h2>
      <p>Startar du en bevakning sparar vi din mejladress och det du söker: område, storlek, hyra, de filter du har valt och, om du vill se bara det du kvalar in på, den inkomst och kötid du har angett.</p>
      <ul>
        <li><b>Varför:</b> för att mejla dig när en ny lägenhet matchar. Vi använder inte uppgifterna till något annat, och vi säljer eller lämnar inte ut dem.</li>
        <li><b>Rättslig grund:</b> ditt samtycke. Du bekräftar bevakningen via en länk i mejlet, och du kan avsluta den när du vill via länken längst ner i varje mejl.</li>
        <li><b>Hur länge:</b> tills du avslutar bevakningen. En bevakning som aldrig bekräftas raderas efter 30 dagar.</li>
        <li><b>Var:</b> uppgifterna lagras hos Supabase i en databas inom EU, och mejlen skickas via Resend. Båda är våra personuppgiftsbiträden och hanterar uppgifterna bara för vår räkning.</li>
      </ul>

      <h2 id="bilder">Bilder och karta</h2>
      <p>Bilderna i annonserna hämtar din webbläsare direkt från hyresvärdens server, precis som när du besöker värdens egen sida. Värden ser då din IP-adress, som vid alla besök på webben. Typsnitt, kartor och teckningar ligger hos oss och hämtas inte från någon annan.</p>

      <h2 id="rattigheter">Dina rättigheter</h2>
      <p>Du har rätt att få veta vilka uppgifter vi har om dig, få dem rättade eller raderade och att återkalla ditt samtycke. Är du missnöjd med hur vi hanterar dina uppgifter kan du klaga hos Integritetsskyddsmyndigheten, <a href="https://www.imy.se" rel="noopener">imy.se</a>.</p>
      <p className="kalla">Senast ändrad {helDag(BYGGD)}.</p>
    </Sida>
  );
}

/* ---------- bevakningens bekräftelse och avslut ---------- */
// Sidorna själva är tomma skal. Skriptet som pratar med bevakningen läggs till av build.mjs, eftersom adressen dit
// sätts först vid bygget. Länken i mejlet går hit, och inte direkt till bevakningen, så att e-posttjänster som
// förhandsläser länkar inte råkar bekräfta eller avsluta något.
function BevSida({ typ }) {
  const bek = typ === "bekrafta";
  return (
    <Sida stig={[["Bevakning", "/#bevakning"], [bek ? "Bekräfta" : "Avsluta"]]} h1={bek ? "Bekräfta din bevakning" : "Avsluta bevakningen"}>
      <div className="bev-sida" id="bev" data-typ={typ}>
        <p className="doc-lead" id="bev-text">{bek ? "Ett ögonblick, vi startar din bevakning." : "Vill du sluta få mejl om nya lägenheter?"}</p>
        {!bek && <p className="knappar"><button type="button" className="btn btn-ink" id="bev-knapp" disabled>Avsluta bevakningen</button></p>}
        <p className="knappar" id="bev-vidare" hidden><a className="btn btn-line" href="/#lediga">Till lediga lägenheter</a></p>
      </div>
    </Sida>
  );
}

export const SIDOR = [
  { path: "hyresvardar/", title: "Hyresvärdar i Helsingborg: kö, inkomstkrav och lediga lägenheter – Lediq", desc: "Så hyr Helsingborgshem, Heimstaden, Brinova och Jefast ut, vad de kräver i inkomst och hur många lägenheter de har lediga just nu.", el: <VardIndex /> },
  ...VARDAR.map((v) => ({ path: `hyresvardar/${v.id}/`, title: `Hyra lägenhet hos ${v.namn} i Helsingborg: kö, krav och lediga just nu – Lediq`, desc: `Så väljer ${v.namn} hyresgäst, vad de kräver i inkomst och vilka lägenheter de har lediga i Helsingborg just nu.`, el: <VardSida v={v} /> })),
  { path: "guider/", title: "Guider för dig som söker hyresrätt i Helsingborg – Lediq", desc: "Snabbspåret, inkomstkraven och lägenhetsbyten, förklarade utifrån värdarnas egna regler och lagen.", el: <GuideIndex /> },
  { path: "guider/snabbsparet/", title: "Snabbspåret: lägenhet hos Helsingborgshem utan kötid – Lediq", desc: "Så fungerar Helsingborgshems Snabbspår, vad det kostar dig i köpoäng och vilka lägenheter som ligger där just nu.", el: <Snabbsparet /> },
  { path: "guider/inkomstkrav/", title: "Inkomstkrav hos hyresvärdarna i Helsingborg – Lediq", desc: "Vad du behöver tjäna för att få hyra hos Helsingborgshem, Heimstaden, Brinova och Jefast, räknat vid olika hyror.", el: <Inkomstkrav /> },
  { path: "guider/byta-lagenhet/", title: "Byta hyresrätt: regler, steg och byten i flera led – Lediq", desc: "Vad hyreslagen kräver för ett lägenhetsbyte, varför du aldrig ska betala för ett kontrakt och hur ett byte i flera led går till.", el: <Byta /> },
  { path: "om/", title: "Om Lediq: så hämtar vi annonserna – Lediq", desc: "Var annonserna kommer ifrån, hur bedömningen görs och vad som gäller för hyresvärdar som vill vara med, ändra något eller tas bort.", el: <Om /> },
  { path: "omraden/", title: "Lediga hyresrätter i Helsingborg, område för område – Lediq", desc: "Hur många lediga hyresrätter det finns i varje område i Helsingborg, vad de kostar och hur långt det är till centrum.", el: <OmradenIndex /> },
  ...OMR.map((o) => ({ path: `omraden/${o.slug}/`, title: `Lediga hyresrätter i ${o.namn}, Helsingborg – Lediq`, desc: `${o.led.length ? `${o.led.length} lediga lägenheter i ${o.namn} just nu, från ${kr(Math.min(...o.led.map((h) => h.rent)))} i månaden` : `Lediga hyresrätter i ${o.namn}`}. Se vilka du kvalar in på, direkt från hyresvärdarna.`, el: <OmradeSida o={o} /> })),
  { path: "hyresmarknaden/", title: "Hyresmarknaden i Helsingborg just nu: hyror, storlekar och vad lönen räcker till – Lediq", desc: "Lediga hyresrätter i Helsingborg i siffror: medianhyror per storlek och område, hur många som går att få utan kö och vad olika löner räcker till.", el: <Hyresmarknaden /> },
  { path: "integritet/", title: "Integritet: så hanterar vi dina uppgifter – Lediq", desc: "Vad som sparas i din webbläsare, vad vi sparar när du startar en bevakning och hur du avslutar den.", el: <Integritet /> },
  { path: "bevakning/bekrafta/", title: "Bekräfta din bevakning – Lediq", desc: "Bekräfta bevakningen av lediga hyresrätter i Helsingborg.", robots: "noindex", el: <BevSida typ="bekrafta" />, bev: "bekrafta" },
  { path: "bevakning/avsluta/", title: "Avsluta bevakningen – Lediq", desc: "Avsluta bevakningen av lediga hyresrätter i Helsingborg.", robots: "noindex", el: <BevSida typ="avsluta" />, bev: "avsluta" },
  ...NU.map((h) => ({ path: `lagenhet/${h.id}/`, title: `${h.title}, ${h.area}: ${h.rooms} rum, ${kr(h.rent)} i månaden – Lediq`,
    desc: `Ledig hyresrätt hos ${h.host}: ${h.rooms} rum och ${h.m2} m² i ${h.area}, Helsingborg. ${kr(h.rent)} i månaden, inflytt ${h.move}${h.sista ? `, sök senast ${datum(h.sista)}` : ""}. Se vad som krävs och om du kvalar in.`,
    bild: h.foto ? fotoUrl(h, 1200, 630) : null, ld: ldLagenhet(h), lagenhet: true, el: <LagenhetSida h={h} /> })),
];
