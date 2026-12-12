// Sidhuvud och sidfot, gemensamma för startsidan och undersidorna.
// `hem` är "" på startsidan (länkarna blir #lediga) och "/" på undersidorna (/#lediga).
import React, { useEffect, useState } from "react";
import { Wordmark } from "./brand.jsx";

export function Header({ hem = "", here = "" }) {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const f = () => setUp(window.scrollY > 8);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const cur = (k) => (here === k ? { "aria-current": "page" } : {});
  return (
    <header className={"hdr" + (up ? " is-up" : "")}>
      <div className="hdr-in">
        <a className="logo" href={hem ? "/" : "#top"} aria-label="Lediq, till startsidan"><Wordmark height={28} /></a>
        <nav className="nav" aria-label="Huvudmeny">
          <a href={hem + "#lediga"}>Lediga lägenheter</a>
          <a href="/hyresvardar/" {...cur("vardar")}>Hyresvärdar</a>
          <a href="/guider/" {...cur("guider")}>Guider</a>
          <a href={hem + "#bevakning"}>Bevakning</a>
          <a href={hem + "#sa-funkar-det"}>Så funkar det</a>
        </nav>
        <a className="hdr-meny" href="#meny">Meny</a>
        <a className="btn btn-ink btn-s" href={hem + "#top"}>Kolla din chans</a>
      </div>
    </header>
  );
}

export function Footer({ hem = "" }) {
  return (
    <footer className="foot" id="meny">
      <div className="wrap foot-grid">
        <div className="foot-brand">
          <a className="logo" href={hem ? "/" : "#top"} aria-label="Lediq, till startsidan"><Wordmark height={28} dark /></a>
          <p>Lediga hyresrätter i Helsingborg, och vilka du kan få.</p>
        </div>
        <nav aria-label="För dig som söker">
          <b>För dig som söker</b>
          <a href={hem + "#lediga"}>Lediga lägenheter</a>
          <a href="/omraden/">Områden</a>
          <a href="/hyresvardar/">Hyresvärdar och deras krav</a>
          <a href="/guider/">Guider</a>
          <a href="/hyresmarknaden/">Hyresmarknaden i siffror</a>
          <a href={hem + "#bevakning"}>Bevakning</a>
          <a href={hem + "#fragor"}>Frågor och svar</a>
        </nav>
        <nav aria-label="Om Lediq">
          <b>Om Lediq</b>
          <a href={hem + "#sa-funkar-det"}>Så funkar det</a>
          <a href="/om/">Så hämtar vi annonserna</a>
          <a href="/om/#for-hyresvardar">För hyresvärdar</a>
          <a href="/integritet/">Integritet</a>
        </nav>
      </div>
      <div className="wrap foot-bottom">
        <span>© 2026 Lediq, Helsingborg</span>
        <span>Annonserna kommer från värdarnas egna sidor, och det är värdens annons som gäller. Kartdata © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a>.{__FLYGKARTA__ ? <> Flygfoto: <a href="/om/#bilderna">Helsingborgs stad</a>, CC BY 4.0.</> : null}</span>
      </div>
    </footer>
  );
}
