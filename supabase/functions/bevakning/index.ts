// Bevakningen hos Lediq: tar emot anmälningar från lediq.se, skickar bekräftelsemejlet och sköter bekräftelse och avslut.
// Mejlen om nya lägenheter skickas av scripts/bevaka.mjs efter varje hämtning (.github/workflows/hamta.yml).
//
//   POST { epost, kriterier, hp }   ny bevakning: sparas obekräftad, och ett mejl med en bekräftelselänk skickas
//   POST { bekrafta: kod }          bekräftar. En mejladress har en bevakning: en ny ersätter den gamla
//   POST { avsluta: kod }           avslutar och raderar bevakningen
//   POST ?avsluta=kod               samma, för e-postprogrammens avsluta-knapp (List-Unsubscribe-Post, RFC 8058)
//
// Länkarna i mejlen går till lediq.se/bevakning/bekrafta/ och /avsluta/, som anropar funktionen när sidan visas
// eller knappen trycks. Så kan e-posttjänster som förhandsläser länkar inte bekräfta eller avsluta något av misstag.
import { createClient } from "npm:@supabase/supabase-js@2";

const SAJT = Deno.env.get("SAJT") ?? "https://lediq.se";
const AVSANDARE = Deno.env.get("AVSANDARE") ?? "Lediq <bevakning@lediq.se>";
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const SALT = Deno.env.get("IP_SALT") ?? "lediq";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const URSPRUNG = [SAJT, SAJT.replace("://", "://www."), "http://127.0.0.1:8765", "http://localhost:8765"];
const cors = (o: string) => ({ "Access-Control-Allow-Origin": URSPRUNG.includes(o) ? o : SAJT, "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "86400", Vary: "Origin" });
const svar = (status: number, body: unknown, o: string) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(o) } });

const kod = () => { const b = new Uint8Array(24); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const KOD = /^[A-Za-z0-9_-]{20,80}$/;
const saltad = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(SALT + "|" + s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
const EPOST = /^[^\s@<>()",;:]{1,64}@[^\s@<>()",;:]{1,190}\.[^\s@<>()",;:]{2,24}$/;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const MASTE: Record<string, string> = { balkong: "Balkong eller uteplats", hiss: "Hiss", disk: "Diskmaskin", tvatt: "Tvättmaskin", varme: "Värme ingår" };
const VARDNAMN: Record<string, string> = { helsingborgshem: "Helsingborgshem", heimstaden: "Heimstaden", brinova: "Brinova", jefast: "Jefast" };
type Krit = { omrade: string; rum: string; max: string; minm2: string; har: string[]; vard: string[]; utanko: boolean; inflytt: string; kvalar: boolean; inkomst: number; kotid: number };

// Bara det vi känner igen sparas, och bara i rimlig storlek.
function rensa(k: any): Krit {
  const t = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const lista = (v: unknown, ok: (x: string) => boolean) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && ok(x)).slice(0, 10) : []);
  return {
    omrade: t(k?.omrade, 60),
    rum: /^[1-4]$/.test(String(k?.rum ?? "")) ? String(k.rum) : "",
    max: /^\d{4,5}$/.test(String(k?.max ?? "")) ? String(k.max) : "",
    minm2: /^\d{2,3}$/.test(String(k?.minm2 ?? "")) ? String(k.minm2) : "",
    har: lista(k?.har, (x) => x in MASTE),
    vard: lista(k?.vard, (x) => /^[a-z0-9-]{2,40}$/.test(x)),
    utanko: k?.utanko === true,
    inflytt: ["nu", "manad"].includes(k?.inflytt) ? k.inflytt : "",
    kvalar: k?.kvalar === true,
    inkomst: Number.isFinite(+k?.inkomst) ? Math.max(0, Math.min(500000, Math.round(+k.inkomst))) : 0,
    kotid: [0, 1, 3, 5].includes(+k?.kotid) ? +k.kotid : 0,
  };
}
const kr = (n: number) => n.toLocaleString("sv-SE") + " kr";
function sammanfatta(k: Krit) {
  const ut = [k.omrade || "Hela Helsingborg", k.rum ? (k.rum === "4" ? "4 rum eller fler" : k.rum + " rum") : "Alla storlekar"];
  if (k.max) ut.push("Högst " + kr(+k.max));
  if (k.minm2) ut.push(k.minm2 + " m² eller större");
  for (const x of k.har) ut.push(MASTE[x]);
  if (k.vard.length) ut.push(k.vard.map((v) => VARDNAMN[v] ?? v).join(" eller "));
  if (k.utanko) ut.push("Bara utan kö");
  if (k.inflytt) ut.push(k.inflytt === "nu" ? "Inflytt omgående" : "Inflytt inom en månad");
  if (k.kvalar) ut.push(`Bara där du kvalar in (${kr(k.inkomst)} före skatt, ${k.kotid ? k.kotid + (k.kotid === 5 ? "+" : "") + " års" : "ingen"} kötid)`);
  return ut;
}

async function mejla(to: string, subject: string, html: string, text: string) {
  if (!RESEND) throw new Error("RESEND_API_KEY saknas");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: AVSANDARE, to: [to], subject, html, text }),
  });
  if (!r.ok) throw new Error(`Resend svarade ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

function bekraftelse(lank: string, k: Krit) {
  const rader = sammanfatta(k);
  const html = `<!DOCTYPE html><html lang="sv"><body style="margin:0;padding:0;background:#F3F3F0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F3F0;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;padding:32px;font-family:Inter,Helvetica,Arial,sans-serif;color:#121212">
<tr><td style="font-size:26px;font-weight:800;letter-spacing:-.03em">Lediq<span style="color:#7FA88A">.</span></td></tr>
<tr><td style="padding-top:20px;font-size:22px;font-weight:600;letter-spacing:-.02em">Bekräfta din bevakning</td></tr>
<tr><td style="padding-top:10px;font-size:16px;line-height:1.55;color:#55524C">Tryck på knappen, så mejlar vi dig när en ny lägenhet i Helsingborg matchar det här:</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6">${rader.map((r) => `&#8226;&nbsp;${esc(r)}`).join("<br>")}</td></tr>
<tr><td style="padding-top:24px"><a href="${lank}" style="display:inline-block;padding:15px 26px;border-radius:999px;background:#121212;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">Starta bevakningen</a></td></tr>
<tr><td style="padding-top:24px;font-size:13px;line-height:1.5;color:#55524C">Har du inte bett om det här kan du strunta i mejlet. Utan bekräftelse händer inget, och vi raderar uppgiften efter 30 dagar.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Bekräfta din bevakning hos Lediq\n\nÖppna länken, så mejlar vi dig när en ny lägenhet i Helsingborg matchar det här:\n${rader.map((r) => "- " + r).join("\n")}\n\n${lank}\n\nHar du inte bett om det här kan du strunta i mejlet. Utan bekräftelse händer inget.`;
  return { html, text };
}

Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(o) });
  if (req.method !== "POST") return svar(405, { fel: "Fel metod." }, o);
  const url = new URL(req.url);

  // Avsluta-knappen i e-postprogrammet
  const direkt = url.searchParams.get("avsluta");
  if (direkt) {
    if (KOD.test(direkt)) await db.from("bevakning").delete().eq("token", direkt);
    return new Response("Bevakningen är avslutad.", { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  let b: any;
  try { b = await req.json(); } catch { return svar(400, { fel: "Felaktig förfrågan." }, o); }

  if (typeof b?.bekrafta === "string") {
    if (!KOD.test(b.bekrafta)) return svar(400, { fel: "Länken är inte hel." }, o);
    const { data: rad, error } = await db.from("bevakning").select("id, epost, bekraftad").eq("token", b.bekrafta).maybeSingle();
    if (error) return svar(500, { fel: "Något gick fel hos oss. Försök igen om en stund." }, o);
    if (!rad) return svar(404, { fel: "Länken fungerar inte längre. Starta bevakningen igen på lediq.se." }, o);
    if (!rad.bekraftad) {
      await db.from("bevakning").update({ bekraftad: new Date().toISOString() }).eq("id", rad.id);
      await db.from("bevakning").delete().eq("epost", rad.epost).neq("id", rad.id); // den nya ersätter den gamla
    }
    return svar(200, { ok: true }, o);
  }

  if (typeof b?.avsluta === "string") {
    if (!KOD.test(b.avsluta)) return svar(400, { fel: "Länken är inte hel." }, o);
    const { error } = await db.from("bevakning").delete().eq("token", b.avsluta);
    if (error) return svar(500, { fel: "Något gick fel hos oss. Försök igen om en stund." }, o);
    return svar(200, { ok: true }, o);
  }

  // Ny bevakning
  if (b?.hp) return svar(200, { ok: true }, o); // fältet som bara robotar fyller i
  const epost = typeof b?.epost === "string" ? b.epost.trim().toLowerCase() : "";
  if (!EPOST.test(epost)) return svar(400, { fel: "Skriv en hel mejladress, till exempel namn@exempel.se." }, o);
  const ip = await saltad((req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim());
  const timme = new Date(Date.now() - 3600e3).toISOString();
  const [{ count: perIp }, { count: perEpost }] = await Promise.all([
    db.from("forsok").select("*", { count: "exact", head: true }).eq("ip", ip).gte("t", timme),
    db.from("bevakning").select("*", { count: "exact", head: true }).eq("epost", epost).is("bekraftad", null).gte("skapad", timme),
  ]);
  if ((perIp ?? 0) >= 8 || (perEpost ?? 0) >= 3) return svar(429, { fel: "För många försök på kort tid. Vänta en stund och försök igen." }, o);
  await db.from("forsok").insert({ ip });

  const k = rensa(b?.kriterier), token = kod();
  const { error } = await db.from("bevakning").insert({ epost, kriterier: k, token });
  if (error) { console.error(error); return svar(500, { fel: "Något gick fel hos oss. Försök igen om en stund." }, o); }
  try {
    const m = bekraftelse(`${SAJT}/bevakning/bekrafta/?t=${token}`, k);
    await mejla(epost, "Bekräfta din bevakning hos Lediq", m.html, m.text);
  } catch (e) {
    console.error(e);
    await db.from("bevakning").delete().eq("token", token);
    return svar(502, { fel: "Vi kunde inte skicka mejlet just nu. Försök igen om en stund." }, o);
  }
  return svar(200, { ok: true }, o);
});
