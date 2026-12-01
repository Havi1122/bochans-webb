// Land och kust till flygkartan (src/flygkarta.js): var det är land, så att havet kan lämnas som rent papper,
// och kustlinjen som ritas ovanpå. Samma kartdata som kvarterskartorna (data/karta.json), omräknad till SWEREF 99 TM.
//
//   <ut>/land.json   { land: [{ p: [E, N, ...], t: [trianglar] }], kust: [[E, N, ...]] }   i hela meter
import { readFileSync, writeFileSync } from "node:fs";
import { trianglar } from "../src/tri.mjs";
import { sweref } from "../src/sweref.mjs";
import { landmassa } from "./stadsmodell.mjs";

export function flygland(ut) {
  const d = JSON.parse(readFileSync(new URL("../data/karta.json", import.meta.url), "utf8"));
  const KX = 111320 * Math.cos((d.o[0] * Math.PI) / 180), KY = 110574;
  const till = (p) => { const u = []; for (let i = 0; i < p.length; i += 2) { const [E, N] = sweref(d.o[0] - (p[i + 1] * d.s) / KY, d.o[1] + (p[i] * d.s) / KX); u.push(Math.round(E), Math.round(N)); } return u; };
  const { land, kust } = landmassa(d);
  const data = { kalla: d.kalla, land: land.map((p) => { const q = till(p); return { p: q, t: trianglar(q) }; }), kust: kust.map(till) };
  const s = JSON.stringify(data);
  writeFileSync(ut + "/land.json", s);
  return Math.round(s.length / 1024);
}
