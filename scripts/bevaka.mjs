// Mejlar dem som har en bekräftad bevakning när en ny lägenhet matchar. Körs efter varje hämtning och publicering
// (.github/workflows/hamta.yml). build.mjs paketerar skriptet till dist/bevaka.mjs, med dagens annonser inbakade.
//
// Ny betyder att vi såg annonsen första gången samma dag som bevakningen bekräftades eller senare, och att den här
// bevakningen inte redan har fått mejl om den. Matchningen och bedömningen är desamma som i listan på lediq.se.
//
//   SUPABASE_PROJECT_REF, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY   saknas någon skickas inget
//   --torr                                                           visa vad som skulle skickas, utan att skicka
import { aktuella, judge, canGet, match, kr, fotoUrl, datum, ST, VARD, MASTE } from "../src/hem.js";
import { SAJT } from "../src/sajt.mjs";

const REF = (process.env.SUPABASE_PROJECT_REF || "").trim();
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "", RESEND = process.env.RESEND_API_KEY || "";
const AVSANDARE = process.env.AVSANDARE || "Lediq <bevakning@lediq.se>";
const TORR = process.argv.includes("--torr");
const MAX = 10; // så många lägenheter står i ett mejl, resten får man se på sajten
if (!REF || !KEY || (!RESEND && !TORR)) { console.log("Bevakningen är inte inställd. Inget skickas."); process.exit(0); }

const BAS = process.env.SUPABASE_URL || `https://${REF}.supabase.co`;      // SUPABASE_URL och RESEND_URL används bara när skriptet provas
const RESEND_API = process.env.RESEND_URL || "https://api.resend.com";
const H = { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" };
async function api(path, opt = {}) {
  const r = await fetch(`${BAS}/rest/v1/${path}`, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error(`${opt.method || "GET"} ${path.split("?")[0]}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const dagI = (ms) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date(ms));
const DAG = dagI(Date.now());
const sov = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Städning: obekräftade bevakningar efter 30 dagar och anmälningsförsök efter två dygn.
if (!TORR) {
  await api(`bevakning?bekraftad=is.null&skapad=lt.${new Date(Date.now() - 30 * 864e5).toISOString()}`, { method: "DELETE" });
  await api(`forsok?t=lt.${new Date(Date.now() - 2 * 864e5).toISOString()}`, { method: "DELETE" });
}

const homes = aktuella(DAG);
const bev = await api("bevakning?select=id,epost,kriterier,token,bekraftad&bekraftad=not.is.null");
const ids = homes.map((h) => h.id);
const skickat = new Set();
for (let i = 0; i < ids.length; i += 80) {
  const rader = await api(`skickat?select=bevakning,annons&annons=in.(${ids.slice(i, i + 80).join(",")})`);
  for (const r of rader || []) skickat.add(r.bevakning + "|" + r.annons);
}

const sammanfatta = (k) => {
  const ut = [k.omrade || "hela Helsingborg", k.rum ? (k.rum === "4" ? "4 rum eller fler" : k.rum + " rum") : "alla storlekar"];
  if (k.max) ut.push("högst " + kr(+k.max));
  if (k.minm2) ut.push(k.minm2 + " m² eller större");
  for (const x of k.har || []) { const m = MASTE.find((y) => y[0] === x); if (m) ut.push(m[1].toLowerCase()); }
  if ((k.vard || []).length) ut.push(k.vard.map((v) => (VARD[v] ? VARD[v].namn : v)).join(" eller "));
  if (k.utanko) ut.push("bara utan kö");
  if (k.kvalar) ut.push("bara där du kvalar in");
  return ut.join(", ");
};
const adress = (k) => {
  const q = new URLSearchParams();
  if (k.omrade) q.set("omrade", k.omrade);
  if (k.rum) q.set("rum", k.rum);
  if (k.max) q.set("max", k.max);
  if (k.minm2) q.set("minm2", k.minm2);
  if ((k.vard || []).length) q.set("vard", k.vard.join(","));
  if ((k.har || []).length) q.set("har", k.har.join(","));
  if (k.utanko) q.set("utanko", "1");
  if (k.kvalar) q.set("kvalar", "1");
  q.set("sort", "ny");
  return `${SAJT}/?${q.toString().replace(/%2C/g, ",")}#lediga`;
};

function mejl(b, nya) {
  const k = b.kriterier || {};
  const avsluta = `${SAJT}/bevakning/avsluta/?t=${b.token}`;
  const visa = nya.slice(0, MAX), fler = nya.length - visa.length;
  const amne = nya.length === 1
    ? `Ny ledig: ${nya[0].title}, ${nya[0].rooms} rum, ${kr(nya[0].rent)}`
    : `${nya.length} nya lediga som matchar din bevakning`;
  const kort = (h) => {
    const lank = `${SAJT}/lagenhet/${h.id}/`;
    const bild = h.foto ? fotoUrl(h, 240, 180) : null; // kvartersteckningen är en svg, och den visar många e-postprogram inte
    const chans = k.kvalar || k.inkomst ? `<span style="display:inline-block;margin-top:6px;padding:3px 9px;border-radius:999px;background:${h.s === "ja" ? "#B5D6BC" : "#F3F3F0"};font-size:12px;font-weight:600;color:#121212">${esc(ST[h.s].label)}</span>` : "";
    return `<tr><td style="padding:12px 0;border-top:1px solid #E6E3DE">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${bild ? `<td width="120" valign="top"><a href="${lank}"><img src="${bild}" width="120" height="90" alt="" style="display:block;width:120px;height:90px;border-radius:12px;object-fit:cover;background:#F3F3F0"></a></td>` : ""}
<td valign="top" style="${bild ? "padding-left:14px;" : ""}font-family:Inter,Helvetica,Arial,sans-serif;color:#121212">
<a href="${lank}" style="color:#121212;font-size:17px;font-weight:600;text-decoration:none">${esc(h.title)}</a>
<div style="font-size:14px;color:#55524C;line-height:1.45">${esc(h.area)} · ${h.rooms} rum · ${h.m2} m² · ${esc(h.host)}</div>
<div style="font-size:14px;color:#55524C;line-height:1.45"><b style="color:#121212">${kr(h.rent)}</b> /mån · Inflytt ${esc(h.move)}${h.sista ? ` · Sista dag ${datum(h.sista)}` : ""}</div>${chans}
</td></tr></table></td></tr>`;
  };
  const html = `<!DOCTYPE html><html lang="sv"><body style="margin:0;padding:0;background:#F3F3F0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F3F0;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;padding:28px;font-family:Inter,Helvetica,Arial,sans-serif;color:#121212">
<tr><td style="font-size:24px;font-weight:800;letter-spacing:-.03em">Lediq<span style="color:#7FA88A">.</span></td></tr>
<tr><td style="padding:16px 0 6px;font-size:21px;font-weight:600;letter-spacing:-.02em">${nya.length === 1 ? "En ny lägenhet matchar din bevakning" : `${nya.length} nya lägenheter matchar din bevakning`}</td></tr>
${visa.map(kort).join("\n")}
<tr><td style="padding-top:18px;border-top:1px solid #E6E3DE"><a href="${adress(k)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:#121212;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none">${fler > 0 ? `Se alla ${nya.length} på Lediq` : nya.length === 1 ? "Se den på Lediq" : "Se dem på Lediq"}</a></td></tr>
<tr><td style="padding-top:22px;font-size:13px;line-height:1.5;color:#55524C">Du bevakar: ${esc(sammanfatta(k))}. Du söker alltid hos hyresvärden, och det är värdens annons som gäller.<br><br>
<a href="${avsluta}" style="color:#55524C">Avsluta bevakningen</a> · <a href="${SAJT}/integritet/" style="color:#55524C">Så hanterar vi din mejladress</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [`${nya.length === 1 ? "En ny lägenhet" : nya.length + " nya lägenheter"} matchar din bevakning hos Lediq:`, "",
    ...visa.map((h) => `${h.title}, ${h.area}: ${h.rooms} rum, ${h.m2} m², ${kr(h.rent)}/mån, ${h.host}${h.sista ? `, sista dag ${datum(h.sista)}` : ""}\n${SAJT}/lagenhet/${h.id}/`),
    "", fler > 0 ? `Se alla ${nya.length}: ${adress(k)}` : `Se dem på Lediq: ${adress(k)}`, "", `Du bevakar: ${sammanfatta(k)}.`, `Avsluta bevakningen: ${avsluta}`].join("\n");
  return { from: AVSANDARE, to: [b.epost], subject: amne, html, text,
    headers: { "List-Unsubscribe": `<https://${REF}.supabase.co/functions/v1/bevakning?avsluta=${b.token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } };
}

const utskick = [];
for (const b of bev || []) {
  const k = b.kriterier || {};
  const fran = dagI(Date.parse(b.bekraftad));
  const f = { area: k.omrade || "", rooms: k.rum || "", max: k.max || "", minm2: k.minm2 || "", vard: k.vard || [], har: k.har || [], utanko: !!k.utanko,
    inflytt: k.inflytt || "", inflyttSenast: k.inflytt === "manad" ? dagI(Date.now() + 31 * 864e5) : null };
  const nya = homes.filter((h) => (h.sedd || h.upplagd) >= fran && !skickat.has(b.id + "|" + h.id) && match(h, f))
    .map((h) => ({ ...h, ...judge(h, k.inkomst || 0, k.kotid || 0) }))
    .filter((h) => !k.kvalar || canGet(h.s))
    .sort((a, c) => ST[a.s].rank - ST[c.s].rank || a.rent - c.rent);
  if (nya.length) utskick.push({ b, nya });
}
console.log(`${(bev || []).length} bekräftade bevakningar, ${utskick.length} får mejl i dag.`);
if (TORR) { for (const u of utskick) console.log(u.b.epost.replace(/^(.).*@/, "$1…@"), u.nya.map((h) => h.id).join(", ")); process.exit(0); }

// Resend tar upp till hundra mejl per anrop. Det som har gått iväg skrivs in direkt, så att ett fel längre fram inte ger dubbletter.
for (let i = 0; i < utskick.length; i += 50) {
  const del = utskick.slice(i, i + 50);
  const r = await fetch(RESEND_API + "/emails/batch", { method: "POST", headers: { Authorization: "Bearer " + RESEND, "Content-Type": "application/json" },
    body: JSON.stringify(del.map((u) => mejl(u.b, u.nya))) });
  if (!r.ok) { console.error(`Resend svarade ${r.status}: ${(await r.text()).slice(0, 300)}`); process.exitCode = 1; break; }
  await api("skickat", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify(del.flatMap((u) => u.nya.map((h) => ({ bevakning: u.b.id, annons: h.id })))) });
  await api(`bevakning?id=in.(${del.map((u) => u.b.id).join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ senast_skickad: new Date().toISOString() }) });
  console.log(`Skickade ${del.length} mejl.`);
  await sov(1100);
}
