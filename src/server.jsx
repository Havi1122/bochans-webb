import React from "react";
import { renderToString, renderToStaticMarkup } from "react-dom/server";
import App from "./App.jsx";
import { SIDOR } from "./sidor.jsx";

// Startsidan renderas för att sedan väckas till liv i webbläsaren. Undersidorna är färdig HTML.
process.stdout.write(JSON.stringify({
  start: renderToString(<App />),
  sidor: SIDOR.map(({ el, ...s }) => ({ ...s, html: renderToStaticMarkup(el) })),
}));
