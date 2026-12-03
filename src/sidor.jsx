// Undersidorna: hyresvärdarna och deras krav, guiderna och sidan om Lediq.
// Sidorna byggs till ren HTML (se build.mjs). Fakta om värdarna kommer från deras egna sidor, se `kalla` i src/vardar.mjs.
import React from "react";
import { Header, Footer } from "./ram.jsx";
import { VARDAR, VARD } from "./vardar.mjs";
import { aktuella, BYGGD, KOLLAD, tid, kr, datum } from "./hem.js";
import { netto } from "./skatt.mjs";
import { KONTAKT, ROBOT, ROBOT_TIDIGARE } from "./sajt.mjs";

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
      <main className="doc">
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
            <a className="led-t" href={"/#annons-" + h.id}>{h.title}</a>
            <span className="led-m">{h.area} · {h.rooms} rum · {h.m2} m²{visaVard ? " · " + h.host : ""}</span>
            <span className="led-p"><b>{kr(h.rent)}</b> · Inflytt {h.move}{h.sista ? " · Sista dag " + datum(h.sista) : ""}</span>
            {h.kind === "snabb" && <span className="tagg">Snabbspår</span>}
            {h.student && <span className="tagg">Student</span>}
          </li>
        ))}
      </ul>
      <p className="kalla">Lästes från värdens sida {LAST}. Klicka på en adress för att se din chans och komma vidare till värdens annons.</p>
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

export const SIDOR = [
  { path: "hyresvardar/", title: "Hyresvärdar i Helsingborg: kö, inkomstkrav och lediga lägenheter – Lediq", desc: "Så hyr Helsingborgshem, Heimstaden, Brinova och Jefast ut, vad de kräver i inkomst och hur många lägenheter de har lediga just nu.", el: <VardIndex /> },
  ...VARDAR.map((v) => ({ path: `hyresvardar/${v.id}/`, title: `Hyra lägenhet hos ${v.namn} i Helsingborg: kö, krav och lediga just nu – Lediq`, desc: `Så väljer ${v.namn} hyresgäst, vad de kräver i inkomst och vilka lägenheter de har lediga i Helsingborg just nu.`, el: <VardSida v={v} /> })),
  { path: "guider/", title: "Guider för dig som söker hyresrätt i Helsingborg – Lediq", desc: "Snabbspåret, inkomstkraven och lägenhetsbyten, förklarade utifrån värdarnas egna regler och lagen.", el: <GuideIndex /> },
  { path: "guider/snabbsparet/", title: "Snabbspåret: lägenhet hos Helsingborgshem utan kötid – Lediq", desc: "Så fungerar Helsingborgshems Snabbspår, vad det kostar dig i köpoäng och vilka lägenheter som ligger där just nu.", el: <Snabbsparet /> },
  { path: "guider/inkomstkrav/", title: "Inkomstkrav hos hyresvärdarna i Helsingborg – Lediq", desc: "Vad du behöver tjäna för att få hyra hos Helsingborgshem, Heimstaden, Brinova och Jefast, räknat vid olika hyror.", el: <Inkomstkrav /> },
  { path: "guider/byta-lagenhet/", title: "Byta hyresrätt: regler, steg och byten i flera led – Lediq", desc: "Vad hyreslagen kräver för ett lägenhetsbyte, varför du aldrig ska betala för ett kontrakt och hur ett byte i flera led går till.", el: <Byta /> },
  { path: "om/", title: "Om Lediq: så hämtar vi annonserna – Lediq", desc: "Var annonserna kommer ifrån, hur bedömningen görs och vad som gäller för hyresvärdar som vill vara med, ändra något eller tas bort.", el: <Om /> },
];
