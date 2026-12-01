// Flygkartan: hela Helsingborg som tuschteckning, sedd från en kamera som flyger över staden.
// Teckningen är gjord av Lantmäteriets flygfoton och ligger som rutor under /flyg/ (se public/verktyg/flygkarta/).
// Där det finns en ledig lägenhet får marken färg: fotots egna färger vid den lägenhet som visas, en grön fläck vid de andra.
//
//   rutorna finns i flera upplösningar. Nära kameran ritas de finaste, längre bort grövre, och bara de som syns laddas
//   kameran tittar alltid åt samma håll och glider mellan målen. Vid långa hopp klipps det via pappersvitt
//   ren WebGL, inga bibliotek
import { sweref } from "./sweref.mjs";

// Var en plats ligger på kartan: meter österut och norrut i SWEREF 99 TM.
export const plats = (lat, lng) => sweref(lat, lng);
// Hur dyrt ett hopp är för en kamera som hela tiden tittar åt samma håll: det som ligger längre in i bilden syns redan,
// det som ligger bakom kameran syns inte alls. Flygturen läggs så att hoppen blir billiga.
export const hoppkostnad = (a, b, riktning = 255) => {
  const v = (riktning * Math.PI) / 180, dx = b[0] - a[0], dy = b[1] - a[1];
  const fram = dx * Math.sin(v) + dy * Math.cos(v), sid = dx * Math.cos(v) - dy * Math.sin(v);
  return Math.hypot(sid, fram < 0 ? fram * 1.6 : fram * 0.6);
};

const LANGST = 520;                 // längre hopp än så här (meter) flygs aldrig, så att marken inte rusar förbi
const LYFT = { tak: 0.8, per: 150, fri: 70, k: 5 };   // under flygningen stiger kameran: ju längre det är kvar, desto högre
const LANDA = { fore: 110, lyft: 0.6 };               // efter ett klipp står kameran en bit före målet och en bit upp
const GLID = 0.3;                   // så stor del av vägen glider kameran mot ett mål som redan står i bild
let RHO = 0.75;                   // en nivå används tills en bildpunkt på skärmen täcker så här stor del av en punkt i rutan
const BAND = 1.14;                  // övergången mellan två nivåer, som andel av avståndet
const FLACK = { stor: [150, 100], liten: [36, 26] }; // färgfläckens radie i bildpunkter vid målet, på bred och smal skärm: vid lägenheten som visas och vid de andra

const VERT = `
attribute vec2 aPos;
uniform vec3 uCam, uRight, uUp, uFwd, uTile; uniform vec4 uK; uniform vec2 uZ;
varying vec2 vUv, vD, vP; varying float vW;
void main(){
  vec2 p = vec2(uTile.x + aPos.x * uTile.z, uTile.y - aPos.y * uTile.z);
  vec3 d = vec3(p, 0.) - uCam;
  float w = dot(d, uFwd);
  gl_Position = vec4(uK.x * dot(d, uRight) + uK.z * w, uK.y * dot(d, uUp) + uK.w * w, uZ.x * w + uZ.y, w);
  vUv = aPos; vD = d.xy; vP = p; vW = w;
}`;
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv, vD, vP; varying float vW;
uniform sampler2D uInk; uniform vec2 uFog, uBand; uniform vec3 uTopp, uLatt; uniform float uVit, uAlfa;
void main(){
  // luftperspektiv: långt bort ritas staden lättare, så att det som ligger nära får stå fram
  float line = mix(texture2D(uInk, vUv).r, 1., uLatt.z * smoothstep(uLatt.x, uLatt.y, vW));
  float dis = smoothstep(uFog.x, uFog.y, length(vD));
  // under texten ovanför staden tonar allt ut i papper
  float topp = 1. - smoothstep(uTopp.x, uTopp.x + uTopp.y, uTopp.z - gl_FragCoord.y);
  gl_FragColor = vec4(mix(vec3(line), vec3(1.), max(max(dis, topp), uVit)), uAlfa * (1. - smoothstep(uBand.x, uBand.y, vW)));
}`;
// En färgfläck läggs ovanpå den färdiga teckningen i två steg: först multipliceras teckningen med färgen (uPass 0),
// sedan läggs färgen till (uPass 1). Tillsammans blir det färg med tuschlinjerna kvar ovanpå, oavsett vilka rutor som ligger under.
const FRAG_FLACK = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv, vD, vP;
uniform sampler2D uFoto; uniform vec4 uLins; uniform vec3 uAcc, uTopp; uniform vec2 uFog; uniform float uVit, uPass, uHarFoto, uLinje;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float brus(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  // ojämn kant, så att färgen ser utflytad ut och inte utstansad
  float n = brus(vP * .045) * .65 + brus(vP * .11) * .35;
  float m = 1. - smoothstep(.68, 1., length(vP - uLins.xy) / max(uLins.z, .001) + (n - .5) * .3);
  float dis = smoothstep(uFog.x, uFog.y, length(vD));
  float topp = 1. - smoothstep(uTopp.x, uTopp.x + uTopp.y, uTopp.z - gl_FragCoord.y);
  float s = smoothstep(0., .8, m) * uLins.w * (1. - max(max(dis, topp), uVit));
  vec3 ph = uHarFoto > .5 ? texture2D(uFoto, vUv).rgb : uAcc;
  gl_FragColor = vec4(uPass < .5 ? vec3(1. - s) + s * uLinje * ph : s * (1. - uLinje) * ph, 1.);
}`;
// Land och kust: enfärgade ytor och linjer i samma kamera.
const VERT2 = `
attribute vec2 aPos;
uniform vec3 uCam, uRight, uUp, uFwd; uniform vec4 uK; uniform vec2 uZ;
varying vec2 vD;
void main(){
  vec3 d = vec3(aPos, 0.) - uCam;
  float w = dot(d, uFwd);
  gl_Position = vec4(uK.x * dot(d, uRight) + uK.z * w, uK.y * dot(d, uUp) + uK.w * w, uZ.x * w + uZ.y, w);
  vD = d.xy;
}`;
const FRAG2 = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vD; uniform vec2 uFog; uniform vec3 uTopp, uCol; uniform float uVit;
void main(){
  float dis = smoothstep(uFog.x, uFog.y, length(vD));
  float topp = 1. - smoothstep(uTopp.x, uTopp.x + uTopp.y, uTopp.z - gl_FragCoord.y);
  gl_FragColor = vec4(mix(uCol, vec3(1.), max(max(dis, topp), uVit)), 1.);
}`;

const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

// vy: { f: brännvidd i bildpunkter, hor: horisontens läge uppifrån, ax, ay: var på skärmen målet ska stå,
//       mpp: meter på marken per bildpunkt vid målet, lut: hur många grader kameran tittar nedåt, topp, botten }
export function createFlygkarta({ canvas, media, bas = "/flyg/", farg, riktning = 255, onFrame, onKlar, onKarta, onTappad, prov = {} }) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: true, powerPreference: "low-power" });
  createFlygkarta.fel = "";
  if (!gl) { createFlygkarta.fel = "webgl saknas"; return null; }
  const ACC = hex(farg[0]);
  if (prov.rho) RHO = prov.rho;
  let lost = false, dead = false;
  const prog = {};
  const setup = () => {
    const bygg = (vs, fs) => {
      const sh = (typ, src) => { const s = gl.createShader(typ); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, "aPos");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const logg = (gl.getProgramInfoLog(p) + " " + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(" | ")).trim();
        createFlygkarta.fel = "shader: " + logg.slice(0, 200);
        if (prov.logg) prov.logg(logg);
        return null;
      }
      const loc = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i), namn = u.name.replace("[0]", ""); loc[namn] = gl.getUniformLocation(p, namn); }
      return { p, loc };
    };
    prog.ruta = bygg(VERT, FRAG); prog.lins = bygg(VERT, FRAG_FLACK); prog.yta = bygg(VERT2, FRAG2);
    if (!prog.ruta || !prog.lins || !prog.yta) return false;
    gl.clearColor(1, 1, 1, 1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    return true;
  };
  try { if (!setup()) { createFlygkarta.fel = createFlygkarta.fel || "shader"; return null; } }
  catch (e) { createFlygkarta.fel = "webgl: " + String((e && e.message) || e).slice(0, 120); return null; }
  const fyrkant = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fyrkant);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic") || gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
  const vitt = gl.createTexture(); // står in för fotot tills det är laddat
  gl.bindTexture(gl.TEXTURE_2D, vitt);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255]));

  const yaw = (riktning * Math.PI) / 180;
  const FWD = [Math.sin(yaw), Math.cos(yaw), 0], RIGHT = [Math.cos(yaw), -Math.sin(yaw), 0], UP = [0, 0, 1], FRAM = [Math.sin(yaw), Math.cos(yaw)];
  let vy = { f: 900, hor: 200, ax: 500, ay: 420, mpp: 0.42, lut: 10, topp: 0, botten: 0 };
  let hy = 200;
  const rikta = () => {
    const th = (vy.lut * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
    FWD[0] = Math.sin(yaw) * c; FWD[1] = Math.cos(yaw) * c; FWD[2] = -s;
    UP[0] = Math.sin(yaw) * s; UP[1] = Math.cos(yaw) * s; UP[2] = c;
    hy = vy.hor + vy.f * Math.tan(th);
  };
  let W = 1, H = 1, dpr = 1, dprNiva = 1, raf = 0, last = 0, drawn = 0, t = 0, seen = true, dirty = true, lugn = false, bildnr = 0, klarSagt = false, forstRitad = 0, saknas = 0, landat = 0;
  const st = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lyft: 0, lv: 0, satt: false, orbit: 0, orbitTo: 0, lx: 0, ly: 0, lxTo: 0, lyTo: 0, sc: 0, scTo: 0, vit: 1, klipp: null };
  const cam = [0, 0, 0], tmp = [0, 0, 0];

  // ---- rutorna ----
  let ix = null, O = [0, 0], NIV = 0, S0 = 1, M0 = 1; // index.json, origo, antal nivåer, sidan på en ruta på nivå 0 i meter, meter per punkt där
  const finns = [], fargFinns = new Set();           // vilka rutor som finns, per nivå
  const rutor = new Map(), foton = new Map();        // nyckel -> { tex, klar, fodd, sedd }
  let hamtar = 0, ko = [], uppladd = [], land = null, kust = null;
  const MAX = { t: 260, f: 40 };
  const textur = (bild, gra) => {
    const tx = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tx);
    const fmt = gra && !utanGra ? gl.LUMINANCE : gl.RGB;
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, bild);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const tva = (n) => (n & (n - 1)) === 0;
    if (tva(bild.width) && tva(bild.height) && prov.mip !== 0) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(prov.aniso || 4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return tx;
  };
  // Läget, för felsökning: hur många rutor som har kommit, hur många som har gått fel och det senaste felet.
  let nKlara = 0, nFel = 0, sistaFel = "", provsteg = 0;
  const misslyckad = (j) => { j.r.fel = true; setTimeout(() => { if (j.karta.get(j.nyckel) === j.r && !j.r.klar) j.karta.delete(j.nyckel); }, 5000); }; // får försöka igen om en stund
  // En ruta avkodas helst utanför huvudtråden. Går inte det i den här webbläsaren görs det med ett vanligt bildelement.
  let utanBitmap = !self.createImageBitmap, utanGra = false;
  const viaBild = (b) => new Promise((ok, fel) => {
    const im = new Image(), adr = URL.createObjectURL(b);
    im.onload = () => { URL.revokeObjectURL(adr); ok(im); };
    im.onerror = () => { URL.revokeObjectURL(adr); fel(new Error("bilden gick inte att läsa")); };
    im.src = adr;
  });
  const avkoda = (b) => (utanBitmap ? viaBild(b) : createImageBitmap(b).catch(() => { utanBitmap = true; return viaBild(b); }));
  const pump = () => {
    const nu = performance.now();
    ko.sort((a, b) => b.vikt - a.vikt);
    while (hamtar < 8 && ko.length) {
      const j = ko.shift();
      j.r.jobb = null;
      if (nu - j.r.senast > 2500) { j.karta.delete(j.nyckel); continue; } // ingen har frågat efter rutan på ett tag: den behövs inte längre
      hamtar++;
      // en ruta som inte kommer inom tio sekunder ges upp, så att ett nät som hänger sig inte stoppar allt
      const stopp = new AbortController(), tid = setTimeout(() => stopp.abort(), 10000);
      fetch(bas + j.adr, { signal: stopp.signal }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error("svar " + r.status))))
        .then(avkoda)
        .then((bild) => { if (!dead) uppladd.push([j, bild]); })
        .catch((e) => { nFel++; sistaFel = String((e && e.message) || e).slice(0, 80); misslyckad(j); })
        .finally(() => { clearTimeout(tid); hamtar--; if (!dead) { pump(); kick(); } });
    }
  };
  const begar = (lager, karta, nyckel, adr, vikt) => {
    let r = karta.get(nyckel);
    if (!r) { r = { tex: null, klar: false, fodd: 0, sedd: bildnr, senast: 0, jobb: null }; karta.set(nyckel, r); r.jobb = { r, adr, vikt, gra: lager === "t", karta, nyckel }; ko.push(r.jobb); }
    else if (r.jobb && vikt > r.jobb.vikt) r.jobb.vikt = vikt; // det som behövs nu går före det som laddas i förväg
    r.senast = performance.now();
    return r;
  };
  // Minnet: rutor som inte har ritats på länge släpps.
  const stada = (karta, max) => {
    if (karta.size <= max) return;
    const gamla = [...karta].filter(([, r]) => r.klar && bildnr - r.sedd > 200).sort((a, b) => a[1].sedd - b[1].sedd);
    for (const [k, r] of gamla.slice(0, karta.size - max)) { gl.deleteTexture(r.tex); karta.delete(k); }
  };

  // ---- kamera ----
  const measure = () => {
    const m = media.getBoundingClientRect();
    if (!m.width || !m.height) return;
    W = m.width; H = m.height;
    // Bilden ritas tätare än skärmens punkter där det behövs, så att de tunna linjerna inte blir taggiga.
    // Vilken nivå av rutorna som används bestäms ändå av skärmens egna punkter (dprNiva), så att det inte kostar mer data.
    const d = window.devicePixelRatio || 1;
    dpr = lugn ? Math.min(d, 1.25) : Math.max(1.5, Math.min(d, 2));
    const tak = Math.sqrt((lugn ? 1500000 : 2600000) / (W * H * dpr * dpr));
    if (tak < 1) dpr *= tak;
    dprNiva = Math.min(dpr, d);
    const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    dirty = true;
  };
  // Strålen från kameran genom den punkt på skärmen där målet ska stå.
  const stralen = () => {
    const sx = (vy.ax - W / 2) / vy.f, sy = -(vy.ay - hy) / vy.f;
    return [FWD[0] + sx * RIGHT[0] + sy * UP[0], FWD[1] + sx * RIGHT[1] + sy * UP[1], FWD[2] + sy * UP[2]];
  };
  const hojden = () => vy.mpp * vy.f * -stralen()[2]; // höjden som ger rätt skala på marken vid målet
  const kameraVid = (x, y, hojd, ut) => {
    const r = stralen(), s = hojd / -r[2];
    ut[0] = x - s * r[0]; ut[1] = y - s * r[1]; ut[2] = hojd;
    return ut;
  };
  const kamera = () => {
    const gunga = st.orbit, a = Math.sin(t * 0.33) * 9 * gunga + st.lx, b = Math.sin(t * 0.21) * 3 * gunga + st.ly;
    kameraVid(st.x, st.y, hojden() * (1 + st.sc * 0.5) * (1 + st.lyft), cam);
    cam[0] += RIGHT[0] * a; cam[1] += RIGHT[1] * a; cam[2] += b;
  };
  const skarmFran = (c, x, y) => {
    const dx = x - c[0], dy = y - c[1], dz = -c[2], w = dx * FWD[0] + dy * FWD[1] + dz * FWD[2];
    if (w < 1) return null;
    return [W / 2 + (vy.f * (dx * RIGHT[0] + dy * RIGHT[1])) / w, hy - (vy.f * (dx * UP[0] + dy * UP[1] + dz * UP[2])) / w, w];
  };
  const trygg = (p, slack = 0) => {
    if (!p) return false;
    const kant = (W < 600 ? 44 : 70) - slack;
    return p[0] > kant && p[0] < W - kant && p[1] > vy.topp + 60 - slack && p[1] < (vy.botten || H) - 10 + slack;
  };
  // Hur kameran tar sig till ett mål: 0 = ligger kvar (målet står redan bra i bild), 1 = flyger, 2 = klipper.
  const vag = (x, y) => {
    // "bra i bild" är en bit in från kanterna, under texten och ovanför raden längst ner i hjälten
    const vila = kameraVid(st.tx, st.ty, hojden(), tmp), p = skarmFran(vila, x, y), smal = W < 600, kant = smal ? 56 : Math.max(120, W * 0.12);
    if (p && p[0] > kant && p[0] < W - kant && p[1] > vy.topp + 120 && p[1] < (vy.botten || H) - (smal ? 64 : 120) && p[2] < 2.2 * vy.mpp * vy.f) return 0;
    const c = kameraVid(st.x + (x - st.x) * 0.6, st.y + (y - st.y) * 0.6, hojden() * (1 + LYFT.tak), tmp);
    return Math.hypot(x - st.x, y - st.y) < LANGST && trygg(skarmFran(c, x, y)) ? 1 : 2;
  };
  // Där staden tonar ut i pappersvitt, i meter från kameran. Följer med när kameran stiger.
  const DIMMA = (hojd) => { const d = hojd / Math.max(0.2, -stralen()[2]); return lugn ? [d * 1.8, d * 4] : [d * 2.4, d * 5.5]; };

  // Så långt bort (meter längs blicken) används en nivå: där täcker en bildpunkt på skärmen 1/RHO punkter i rutan.
  const langst = (z) => (vy.f * dprNiva * M0 * 2 ** z) / RHO;
  // Går igenom rutorna som syns från en kamera. fn(z, i, j, wmin) för varje ruta som finns och syns, grövsta först,
  // och ger rutan tillbaka. En ruta räknas som täckt om den är laddad och helt framtonad, eller ligger utanför bild.
  // Den del av marken som syns från en kamera är en fyrhörning: strålarna genom bildens hörn, förda ner till marken
  // (eller ut till diset). Ger en funktion som säger om en ruta [x0, x1] x [y0, y1], räknat från kameran, ligger helt utanför.
  const mark = new Float64Array(8), omfang = [0, 0, 0, 0];
  const markyta = (c, bort) => {
    const hu = ((W / 2) / vy.f) * 1.04, v0 = (hy - (vy.botten || H)) / vy.f - 0.04, v1 = (hy - Math.max(0, vy.topp - 8)) / vy.f;
    [[-hu, v0], [hu, v0], [hu, v1], [-hu, v1]].forEach(([u, v], q) => {
      const rx = FWD[0] + u * RIGHT[0] + v * UP[0], ry = FWD[1] + u * RIGHT[1] + v * UP[1], rz = FWD[2] + v * UP[2], l = Math.hypot(rx, ry) || 1;
      const s = rz < -0.01 ? Math.min(c[2] / -rz, bort / l) : bort / l;
      mark[2 * q] = rx * s; mark[2 * q + 1] = ry * s;
    });
    // hörnen ska gå moturs sedda uppifrån
    if ((mark[2] - mark[0]) * (mark[5] - mark[1]) - (mark[3] - mark[1]) * (mark[4] - mark[0]) < 0) for (const [a, b] of [[0, 6], [2, 4]]) for (let e = 0; e < 2; e++) { const v = mark[a + e]; mark[a + e] = mark[b + e]; mark[b + e] = v; }
    let mx0 = Infinity, mx1 = -Infinity, my0 = Infinity, my1 = -Infinity;
    for (let q = 0; q < 4; q++) { mx0 = Math.min(mx0, mark[2 * q]); mx1 = Math.max(mx1, mark[2 * q]); my0 = Math.min(my0, mark[2 * q + 1]); my1 = Math.max(my1, mark[2 * q + 1]); }
    omfang[0] = mx0; omfang[1] = mx1; omfang[2] = my0; omfang[3] = my1;
    return (x0, y0, x1, y1) => {
      if (x1 < mx0 || x0 > mx1 || y1 < my0 || y0 > my1) return true;
      for (let q = 0; q < 4; q++) {
        const ax = mark[2 * q], ay = mark[2 * q + 1], ex = mark[(2 * q + 2) % 8] - ax, ey = mark[(2 * q + 3) % 8] - ay;
        // det som ligger till höger om en kant är utanför
        if (ex * (y0 - ay) - ey * (x0 - ax) < 0 && ex * (y0 - ay) - ey * (x1 - ax) < 0 && ex * (y1 - ay) - ey * (x0 - ax) < 0 && ex * (y1 - ay) - ey * (x1 - ax) < 0) return true;
      }
      return false;
    };
  };
  const genom = (c, bort, fn) => {
    const top = NIV - 1, S = S0 * 2 ** top, utanfor = markyta(c, bort), [mx0, mx1, my0, my1] = omfang;
    const ga = (z, i, j) => {
      const s = S0 * 2 ** z, x0 = i * s - c[0], y0 = -j * s - c[1];
      if (utanfor(x0, y0 - s, x0 + s, y0)) return true;
      let wmin = Infinity, wmax = -Infinity;
      for (let q = 0; q < 4; q++) { const w = (x0 + (q & 1) * s) * FWD[0] + (y0 - (q >> 1) * s) * FWD[1] - c[2] * FWD[2]; if (w < wmin) wmin = w; if (w > wmax) wmax = w; }
      wmin = Math.max(1, wmin);
      if (z < top && wmin >= langst(z)) return false; // så här långt bort ritas en grövre nivå
      const r = fn(z, i, j, wmin);
      if (!r || !r.klar) return false;
      if (z > 0 && wmin < langst(z - 1)) {
        let barn = 0;
        for (let q = 0; q < 4; q++) { const a = 2 * i + (q & 1), b = 2 * j + (q >> 1); if (finns[z - 1].has(a + "_" + b) && ga(z - 1, a, b)) barn++; }
        r.dold = barn === 4 && wmax < langst(z - 1) / BAND; // helt täckt av finare rutor
      } else r.dold = false;
      return r.alfa >= 1;
    };
    const i0 = Math.floor((c[0] + mx0) / S), i1 = Math.floor((c[0] + mx1) / S), j0 = Math.floor(-(c[1] + my1) / S), j1 = Math.floor(-(c[1] + my0) / S);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (finns[top].has(i + "_" + j)) ga(top, i, j);
  };
  // Grövre rutor hämtas före finare och nära före fjärran. Det som syns just nu går före det som laddas i förväg.
  const hamtaRuta = (z, i, j, wmin, nu) => begar("t", rutor, z + "/" + i + "_" + j, `t/${z}/${i}_${j}.webp`, (nu ? 1e8 : 0) + z * 1e6 - wmin);
  // Laddar rutorna kring ett mål i förväg: där kameran står när den är framme, och efter ett klipp också där den landar.
  let kvarAttLadda = 0, forberett = null, forberettNar = 0; // nästa mål, som laddas i förväg nivå för nivå tills allt finns
  const runtom = (x, y, klipp) => {
    if (!ix) return;
    kvarAttLadda = 0;
    const h = hojden();
    for (const [fore, lyft] of klipp ? [[LANDA.fore, LANDA.lyft], [0, 0]] : [[0, 0]]) {
      const c = kameraVid(x - FRAM[0] * fore, y - FRAM[1] * fore, h * (1 + lyft), tmp);
      genom(c, DIMMA(h * (1 + lyft))[1], (z, i, j, wmin) => { const r = hamtaRuta(z, i, j, wmin, false); r.sedd = bildnr; if (!r.klar) { r.alfa = 0; kvarAttLadda++; } else if (r.alfa === undefined) r.alfa = 1; return r; });
    }
  };

  // ---- färgfläckarna ----
  let lediga = [], aktiv = null, fotoKlart = false; // [{ id, x, y, r, f }], r = radie just nu, f = hur mycket foto (0..1)
  // Fotorutorna under en färgfläck. Begär dem, och säger om alla har kommit.
  const fotoKring = (x, y, vikt) => {
    const s = S0 * 2, rad = radie(true) * 1.25;
    let alla = true;
    for (let j = Math.floor((-y - rad) / s); j <= Math.floor((-y + rad) / s); j++) for (let i = Math.floor((x - rad) / s); i <= Math.floor((x + rad) / s); i++) {
      if (!fargFinns.has(i + "_" + j)) continue;
      const fr = begar("f", foton, i + "_" + j, `f/1/${i}_${j}.webp`, vikt);
      fr.sedd = bildnr;
      if (!fr.klar) alla = false;
    }
    return alla;
  };
  const radie = (stor) => (stor ? FLACK.stor : FLACK.liten)[W < 600 ? 1 : 0] * vy.mpp; // i meter på marken
  const flackar = (dt) => {
    let ror = false;
    for (const l of lediga) {
      const ar = l.id === aktiv, rTo = radie(ar), fTo = ar && fotoKlart ? 1 : 0, k = 1 - Math.exp(-dt * (ar ? 5 : 7));
      if (Math.abs(rTo - l.r) > 0.2) { l.r += (rTo - l.r) * k; ror = true; } else l.r = rTo;
      if (Math.abs(fTo - l.f) > 0.01) { l.f += (fTo - l.f) * k; ror = true; } else l.f = fTo;
    }
    return ror;
  };

  const kamerauniformer = (loc, dim) => {
    gl.uniform3f(loc.uCam, cam[0], cam[1], cam[2]);
    gl.uniform3f(loc.uRight, RIGHT[0], RIGHT[1], RIGHT[2]); gl.uniform3f(loc.uUp, UP[0], UP[1], UP[2]); gl.uniform3f(loc.uFwd, FWD[0], FWD[1], FWD[2]);
    gl.uniform4f(loc.uK, (2 * vy.f) / W, (2 * vy.f) / H, 0, 1 - (2 * hy) / H);
    gl.uniform2f(loc.uZ, 1.0002, -4);
    gl.uniform2f(loc.uFog, dim[0], dim[1]);
    if (loc.uLatt) { const d = cam[2] / Math.max(0.2, -stralen()[2]); gl.uniform3f(loc.uLatt, d * 1.15, d * 2.5, 0.5); }
    gl.uniform3f(loc.uTopp, (vy.topp - 6) * dpr, 44 * dpr, canvas.height);
    gl.uniform1f(loc.uVit, st.vit);
  };
  const draw = (now) => {
    kamera();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.STENCIL_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    if (!ix) return;
    bildnr++;
    const dim = DIMMA(cam[2]), niv = [];
    for (let z = 0; z < NIV; z++) niv.push([]);
    let vantar = 0, tonar = false;
    genom(cam, dim[1], (z, i, j, wmin) => {
      const r = hamtaRuta(z, i, j, wmin, true);
      r.sedd = bildnr;
      if (!r.klar) { if (!r.fel) vantar++; return r; }
      r.alfa = Math.min(1, (now - r.fodd) / 260);
      if (r.alfa < 1) tonar = true;
      niv[z].push([i, j, r]);
      return r;
    });
    // Fotot till fläcken vid lägenheten som visas: alla fotorutor under den ska finnas innan färgen tonas fram,
    // annars syns skarven mellan en ruta som har kommit och en som inte har det.
    const a = aktiv && lediga.find((l) => l.id === aktiv);
    if (a) { const alla = fotoKring(a.x, a.y, 1e8 + 5e5); if (alla !== fotoKlart) { fotoKlart = alla; dirty = true; } }
    pump();
    // land: bara där det är land ritas rutorna, så att havet blir rent papper
    if (land) {
      const p = prog.yta;
      gl.useProgram(p.p); kamerauniformer(p.loc, dim);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.colorMask(false, false, false, false);
      gl.bindBuffer(gl.ARRAY_BUFFER, land.b); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, land.n);
      gl.colorMask(true, true, true, true); gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, fyrkant); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    {
      const p = prog.ruta;
      gl.useProgram(p.p); kamerauniformer(p.loc, dim);
      gl.uniform1i(p.loc.uInk, 0); gl.activeTexture(gl.TEXTURE0);
      for (let z = NIV - 1; z >= 0; z--) {
        const s = S0 * 2 ** z, F = langst(z);
        if (z === NIV - 1) gl.uniform2f(p.loc.uBand, 1e9, 2e9); else gl.uniform2f(p.loc.uBand, F / BAND, F);
        for (const [i, j, r] of niv[z]) {
          if (r.dold) continue;
          gl.bindTexture(gl.TEXTURE_2D, r.tex);
          gl.uniform3f(p.loc.uTile, i * s, -j * s, s);
          gl.uniform1f(p.loc.uAlfa, r.alfa);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
    }
    // färgfläckarna: en grön lavering vid varje ledig lägenhet, och fotots egna färger vid den som visas
    if (lediga.length) {
      const p = prog.lins, utanfor = markyta(cam, dim[1]);
      gl.useProgram(p.p); kamerauniformer(p.loc, dim);
      gl.uniform1i(p.loc.uFoto, 0); gl.uniform3f(p.loc.uAcc, ACC[0], ACC[1], ACC[2]); gl.activeTexture(gl.TEXTURE0);
      const lagg = (x0, y0, s, tex) => { // en fyrkant på marken, ritad i två steg
        gl.bindTexture(gl.TEXTURE_2D, tex || vitt);
        gl.uniform1f(p.loc.uHarFoto, tex ? 1 : 0); gl.uniform1f(p.loc.uLinje, tex ? 0.6 : 0.8);
        gl.uniform3f(p.loc.uTile, x0, y0, s);
        gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.uniform1f(p.loc.uPass, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(p.loc.uPass, 1); gl.drawArrays(gl.TRIANGLES, 0, 6);
      };
      for (const l of lediga) {
        const rad = l.r * 1.25;
        if (l.r < 0.5 || utanfor(l.x - rad - cam[0], l.y - rad - cam[1], l.x + rad - cam[0], l.y + rad - cam[1])) continue;
        if (l.f < 0.99) { gl.uniform4f(p.loc.uLins, l.x, l.y, l.r, 1 - l.f); lagg(l.x - rad, l.y + rad, 2 * rad, null); }
        if (l.f > 0.01) {
          gl.uniform4f(p.loc.uLins, l.x, l.y, l.r, l.f);
          const s = S0 * 2;
          for (let j = Math.floor((-l.y - rad) / s); j <= Math.floor((-l.y + rad) / s); j++) for (let i = Math.floor((l.x - rad) / s); i <= Math.floor((l.x + rad) / s); i++) {
            const fr = foton.get(i + "_" + j);
            if (fr && fr.klar) { fr.sedd = bildnr; lagg(i * s, -j * s, s, fr.tex); }
          }
        }
      }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.disable(gl.BLEND);
    gl.disable(gl.STENCIL_TEST);
    if (kust) {
      const p = prog.yta;
      gl.useProgram(p.p); kamerauniformer(p.loc, [dim[0] * 0.7, dim[1] * 0.9]);
      gl.uniform3f(p.loc.uCol, 0.19, 0.19, 0.19);
      gl.bindBuffer(gl.ARRAY_BUFFER, kust.b); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.LINES, 0, kust.n);
    }
    saknas = vantar;
    stada(rutor, MAX.t); stada(foton, MAX.f);
    if (tonar) dirty = true;
    if (prov.stat) { prov.stat.ritade = niv.map((l) => l.filter((r) => !r[2].dold).length); prov.stat.laddade = rutor.size; prov.stat.foton = foton.size; prov.stat.dpr = dpr; }
    if (onFrame) onFrame();
    if (!klarSagt && st.satt && niv.some((l) => l.length)) {
      if (!forstRitad) forstRitad = now;
      // klar när allt som syns har kommit. Dröjer de sista rutorna räcker det att resten har stått i bild i tre sekunder.
      if ((!vantar && !uppladd.length) || now - forstRitad > 3000) { klarSagt = true; if (onKlar) onKlar(); }
      else dirty = true;
    }
  };

  let matt = 0, mattMs = 0;
  const frame = (now) => {
    raf = 0;
    if (dead || lost) return;
    const dt = Math.min(0.12, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = false;
    // ett fåtal rutor per bild förs över till grafikkortet, så att det inte hackar
    let nya = false;
    for (let n = 0; n < 6 && uppladd.length; n++) {
      const [j, bild] = uppladd.shift();
      let tex = null, om = false;
      try { tex = textur(bild, j.gra); } catch (e) { sistaFel = "textur: " + String((e && e.message) || e).slice(0, 60); }
      // De första rutorna kontrolleras. Tar grafikkortet inte emot dem byts sättet ut: först bildelement i stället för
      // ImageBitmap, sedan färg i stället för gråskala. Rutan hämtas då om direkt.
      if (tex && provsteg < 3) {
        const fel = gl.getError();
        if (!fel) provsteg = 3;
        else { gl.deleteTexture(tex); tex = null; om = true; sistaFel = "textur: gl " + fel; provsteg++; if (provsteg === 1 && !utanBitmap) utanBitmap = true; else utanGra = true; }
      }
      if (bild.close) bild.close();
      if (!tex) { nFel++; if (om) { j.karta.delete(j.nyckel); dirty = true; } else misslyckad(j); continue; }
      j.r.tex = tex; j.r.klar = true; j.r.fodd = now; nKlara++; moving = true; nya = true;
    }
    // rutorna laddas grövsta nivån först. När en nivå har kommit begärs nästa, också för målet som laddas i förväg.
    if (forberett && (nya || now - forberettNar > 400)) { forberettNar = now; runtom(forberett[0], forberett[1], forberett[2]); if (!kvarAttLadda) forberett = null; pump(); }
    const ease = (cur, to, k) => {
      if (cur === to) return to;
      const n = cur + (to - cur) * (1 - Math.exp(-dt * k));
      if (Math.abs(to - n) < 0.0005) return to;
      moving = true;
      return n;
    };
    if (st.klipp) {
      // klipp: bilden bleks till papper, kameran flyttas och bilden tonas in igen
      st.vit = Math.min(1, st.vit + dt / 0.2);
      const broms = Math.exp(-dt * 5);
      st.x += st.vx * dt; st.y += st.vy * dt; st.vx *= broms; st.vy *= broms;
      if (st.vit >= 1) { st.x = st.klipp[0]; st.y = st.klipp[1]; st.vx = st.vy = 0; st.lyft = LANDA.lyft; st.lv = 0; st.klipp = null; landat = now; saknas = 1; }
      moving = true;
    } else {
      // bilden tonas in när rutorna på det nya stället har kommit, eller senast efter en dryg sekund
      if (st.vit > 0 && klarSagt) { if (!saknas || now - landat > 1300 || st.vit < 1) st.vit = Math.max(0, st.vit - dt / 0.36); moving = true; }
      // flygningen räknas i korta steg, så att den tar lika lång tid på en långsam telefon som på en snabb dator
      for (let n = Math.ceil(dt / 0.02), h = dt / n, i = 0; i < n; i++) {
        const om = 2, fx = st.tx - st.x, fy = st.ty - st.y;
        if (Math.abs(fx) + Math.abs(fy) > 0.05 || Math.abs(st.vx) + Math.abs(st.vy) > 0.05) {
          st.vx += (om * om * fx - 2 * om * st.vx) * h; st.vy += (om * om * fy - 2 * om * st.vy) * h;
          st.x += st.vx * h; st.y += st.vy * h;
          moving = true;
        }
        const lm = Math.min(LYFT.tak, Math.max(0, Math.hypot(fx, fy) - LYFT.fri) / LYFT.per);
        if (Math.abs(lm - st.lyft) > 0.0005 || Math.abs(st.lv) > 0.0005) {
          st.lv += (LYFT.k * LYFT.k * (lm - st.lyft) - 2 * LYFT.k * st.lv) * h;
          st.lyft = Math.max(0, st.lyft + st.lv * h);
          moving = true;
        } else { st.lyft = lm; st.lv = 0; }
      }
    }
    st.lx = ease(st.lx, st.lxTo, 3); st.ly = ease(st.ly, st.lyTo, 3); st.sc = ease(st.sc, st.scTo, 8);
    if (flackar(dt)) moving = true;
    const lively = moving;
    st.orbit = ease(st.orbit, st.orbitTo, 1.1);
    if (st.orbit > 0) { t += dt; if (st.orbitTo > 0) moving = true; }
    if (dirty || lively || now - drawn > 30) {
      const t0 = performance.now();
      dirty = false;
      draw(now);
      drawn = now;
      if (!lugn && klarSagt && matt < 50) {
        gl.finish(); mattMs += performance.now() - t0;
        if (++matt === 50 && mattMs / 50 > 26) { lugn = true; canvas.dataset.lugn = "1"; measure(); }
      }
    }
    if ((moving || dirty || ko.length || hamtar || uppladd.length) && seen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (raf || dead || lost || !seen || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(() => { measure(); kick(); });
  ro.observe(media);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; kick(); }, { rootMargin: "80px" });
  io.observe(media);
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e) => { e.preventDefault(); lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; if (onTappad) onTappad("grafikminnet togs ifrån sidan"); };
  canvas.addEventListener("webglcontextlost", onLost);

  const buffert = (a) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return { b, n: a.length / 2 }; };
  fetch(bas + "index.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error("index")))).then((d) => {
    if (dead) return;
    ix = d; O = d.origo; NIV = d.nivaer; M0 = d.m0; S0 = d.ruta * d.m0;
    for (let z = 0; z < NIV; z++) finns.push(new Set((d.t[z] || []).map((r) => r[0] + "_" + r[1])));
    for (const r of (d.f && d.f[1]) || []) fargFinns.add(r[0] + "_" + r[1]);
    if (pending) { const p = pending; pending = null; api.ledigt(p.lediga); if (p.mal) api.mal(p.mal[0], p.mal[1], true); }
    if (onKarta) onKarta();
    dirty = true; kick();
    // land och kust (valfritt): trianglar och linjer i SWEREF, i meter
    if (d.land) fetch(bas + d.land).then((r) => r.json()).then((l) => {
      if (dead) return;
      const m = [], k = [];
      for (const y of l.land) for (const i of y.t) m.push(y.p[2 * i] - O[0], y.p[2 * i + 1] - O[1]);
      for (const p of l.kust) for (let i = 0; i + 3 < p.length; i += 2) k.push(p[i] - O[0], p[i + 1] - O[1], p[i + 2] - O[0], p[i + 3] - O[1]);
      land = buffert(m); kust = buffert(k); dirty = true; kick();
    }).catch(() => {});
  }).catch((e) => { if (onTappad) onTappad("kartans index kom inte: " + String((e && e.message) || e).slice(0, 60)); });

  // Det som sägs innan index.json har kommit sparas och görs när kartan finns.
  let pending = { lediga: [], mal: null };
  rikta();
  measure();

  const api = {
    // layouten: brännvidd, horisont, var målet står på skärmen och skalan på marken där
    bild(v) { vy = { ...vy, ...v }; rikta(); dirty = true; kick(); },
    // lägenheterna som ska ha färg: [{ id, x, y }] i SWEREF
    ledigt(lista) {
      if (!ix) { pending.lediga = lista; return; }
      const gamla = new Map(lediga.map((l) => [l.id, l]));
      lediga = lista.map((l) => { const g = gamla.get(l.id); return { id: l.id, x: l.x - O[0], y: l.y - O[1], r: g ? g.r : 0, f: g ? g.f : 0 }; });
      dirty = true; kick();
    },
    // vilken lägenhet som visas: den får fotots färger
    visa(id) { aktiv = id; kick(); },
    // flyg mot en punkt på marken. Kameran flyger om målet kommer i bild när den har hunnit en bit på väg och stigit, annars klipps det.
    mal(E, N, direkt = false) {
      if (!ix) { pending.mal = [E, N]; return; }
      const x = E - O[0], y = N - O[1], hur = st.satt && !direkt ? vag(x, y) : 2;
      // målet står redan bra i bild: kameran glider bara en liten bit ditåt, och färgen och nålen flyttar sig
      if (hur === 0) { st.tx += (x - st.tx) * GLID; st.ty += (y - st.ty) * GLID; runtom(st.tx, st.ty, false); pump(); kick(); return; }
      st.tx = x; st.ty = y;
      if (!st.satt || direkt) { st.x = x; st.y = y; st.vx = st.vy = 0; st.lyft = st.lv = 0; st.klipp = null; st.satt = true; }
      else st.klipp = hur === 1 ? null : [x - FRAM[0] * LANDA.fore, y - FRAM[1] * LANDA.fore];
      forberett = [x, y, hur === 2]; runtom(x, y, hur === 2); pump(); kick();
    },
    // Laddar i förväg det som behövs för nästa mål, om kameran måste flytta sig dit. Ger sant när kameran kan ta sig dit
    // utan att bilden står tom: målet står redan i bild, går att flyga till, eller så är rutorna där framme laddade.
    forbered(E, N) {
      if (!ix || !st.satt) return false;
      const x = E - O[0], y = N - O[1], hur = vag(x, y);
      fotoKring(x, y, 5e5);
      if (!hur) { pump(); return true; }
      forberett = [x, y, hur === 2]; runtom(x, y, hur === 2); pump(); kick();
      return hur === 1 || !kvarAttLadda;
    },
    // Var nålen för en plats ska stå på skärmen, och om den får plats där: [x, y, syns].
    nal(E, N, slack = 0) {
      if (!ix) return null;
      const p = skarmFran(cam, E - O[0], N - O[1]);
      if (!p) return null;
      return [p[0], Math.max(p[1], vy.topp + 100), st.vit < 0.3 && trygg(p, slack)];
    },
    // finns platsen på kartan? (Kartan täcker inte hela kommunen.)
    finns(E, N) { const s = S0 * 2; return !!ix && finns[1].has(Math.floor((E - O[0]) / s) + "_" + Math.floor(-(N - O[1]) / s)); },
    // är allt som syns just nu laddat och ritat?
    redo() { return !!ix && klarSagt && !saknas && !ko.length && !hamtar && !uppladd.length && st.vit === 0; },
    // läget just nu, för felsökningsraden
    status() { return { klar: klarSagt, index: !!ix, satt: st.satt, rutor: nKlara, fel: nFel, ko: ko.length + hamtar + uppladd.length, sista: sistaFel, lugn, bitmap: !utanBitmap, gra: !utanGra, yta: canvas.width + "x" + canvas.height }; },
    orbit(on) { st.orbitTo = on ? 1 : 0; kick(); },
    tilt(x, y) { st.lxTo = x; st.lyTo = y; kick(); },
    scroll(y) { st.scTo = y; kick(); },
    snap() { st.orbit = st.orbitTo; st.lx = st.lxTo; st.ly = st.lyTo; st.sc = st.scTo; st.x = st.tx; st.y = st.ty; st.vx = st.vy = 0; st.lyft = st.lv = 0; st.klipp = null; if (klarSagt) st.vit = 0; for (const l of lediga) { const ar = l.id === aktiv; l.r = radie(ar); l.f = ar ? 1 : 0; } dirty = true; kick(); },
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      const ext = gl.getExtension("WEBGL_lose_context");
      if (ext) ext.loseContext();
    },
  };
  return api;
}
