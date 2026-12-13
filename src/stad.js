// Den levande staden i hjälten.
// En tuschteckning av Helsingborg som får riktig färg där det finns en ledig lägenhet, och som rör sig
// långsamt i djupled som om kameran svävade. Kameran kan också flyga: glida och zooma mot ett ställe i staden.
// Ren WebGL, inga bibliotek.
//
//   teckningen (ink) och fotot (photo) är samma vy, djupkartan (depth) är ljus där något är nära kameran
//   fotots alfakanal är en landmask: himmel och öppet vatten färgläggs aldrig
//   en "lins" är en fläck där teckningen går över i foto: en per nål, plus en som följer muspekaren
//
// Allt mäts i andelar av stadsbilden (u åt höger, v nedåt). Bilderna tas fram av brand/stad.py.

export const LENSES = 8;
export const FOCUS = 0.3; // djupet som står still när kameran rör sig

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform vec4 uScene;
uniform sampler2D uInk;
uniform sampler2D uPhoto;
uniform sampler2D uDepth;
uniform vec2 uPar;
uniform vec3 uView; // kamerans mittpunkt (u, v) och zoom
uniform vec2 uTop;  // var texten ovanför slutar och hur lång övergången är, i bildpunkter från överkanten
uniform vec4 uLens[${LENSES}];

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 s = (px - uScene.xy) / uScene.zw;
  float inside = step(0., s.x) * step(s.x, 1.) * step(0., s.y) * step(s.y, 1.);
  s = clamp(s, 0., 1.);
  s = uView.xy + (s - .5) / uView.z;

  // kameran rör sig: det som ligger nära flyttar sig mer än det som ligger långt bort
  vec2 uv = s;
  for (int i = 0; i < 3; i++) uv = s + (texture2D(uDepth, uv).r - ${FOCUS.toFixed(2)}) * uPar;
  uv = clamp(uv, .001, .999);

  vec3 col = texture2D(uInk, uv).rgb;
  vec4 ph4 = texture2D(uPhoto, uv);
  vec3 ph = ph4.rgb;

  // linserna, med ojämn kant så att färgen ser utflytad ut och inte utstansad
  vec2 q = uv * vec2(2., 1.);
  float n = noise(q * 13.) * .65 + noise(q * 31.) * .35;
  float m = 0.;
  for (int i = 0; i < ${LENSES}; i++) {
    vec4 L = uLens[i];
    float d = length(q - L.xy * vec2(2., 1.)) / max(L.z, .0001) + (n - .5) * .3;
    m = max(m, L.w * (1. - smoothstep(.68, 1., d)));
  }
  // himmel och öppet vatten färgläggs aldrig (fotots alfakanal), annars blir det en färgad dimma ovanför husen
  m *= ph4.a * smoothstep(0., .05, uv.x) * smoothstep(0., .05, 1. - uv.x) * smoothstep(0., .05, 1. - uv.y);

  // i fläcken: fotots färger, med tuschlinjerna kvar ovanpå. Linjerna tunnas ut mot mitten, där det blir rent foto.
  float line = dot(col, vec3(.299, .587, .114));
  vec3 painted = ph * mix(1., line, mix(.55, .1, smoothstep(.6, 1., m)));
  col = mix(col, painted, smoothstep(0., .8, m));

  // under texten ovanför tonar staden alltid ut i vitt, så att den inte kryper upp under texten när kameran flyger
  col = mix(vec3(1.), col, smoothstep(uTop.x, uTop.x + uTop.y, px.y));
  gl_FragColor = vec4(mix(vec3(1.), col, inside), 1.);
}`;

export const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

export function createCity({ canvas, media, scene, ink, photo, depth, onFrame }) {
  const opts = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" };
  let gl2 = true;
  let gl = canvas.getContext("webgl2", opts);
  if (!gl) { gl2 = false; gl = canvas.getContext("webgl", opts); }
  if (!gl) return null;

  // djupet behövs också här i skriptet, för att nålarna ska följa med husen de står på
  const dc = document.createElement("canvas");
  dc.width = 256; dc.height = 128;
  const d2 = dc.getContext("2d", { willReadFrequently: true });
  d2.drawImage(depth, 0, 0, dc.width, dc.height);
  const dpx = d2.getImageData(0, 0, dc.width, dc.height).data;
  const depthAt = (u, v) => {
    const x = Math.max(0, Math.min(dc.width - 1, Math.round(u * (dc.width - 1))));
    const y = Math.max(0, Math.min(dc.height - 1, Math.round(v * (dc.height - 1))));
    return dpx[(y * dc.width + x) * 4] / 255;
  };

  const loc = {};
  let lost = false;

  const setup = () => {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const tex = (img, unit, name, mip, fmt = gl.RGB) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mip && gl2) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(prog, name), unit);
    };
    tex(ink, 0, "uInk", true);
    tex(photo, 1, "uPhoto", true, gl.RGBA);
    tex(depth, 2, "uDepth", false);
    for (const k of ["uRes", "uScene", "uPar", "uLens", "uView", "uTop"]) loc[k] = gl.getUniformLocation(prog, k);
    return true;
  };
  try {
    if (!setup()) return null;
  } catch (e) {
    return null;
  }

  const L = Array.from({ length: LENSES }, () => ({ u: 0.5, v: 0.5, r: 0, a: 0, tu: 0.5, tv: 0.5, tr: 0, ta: 0, follow: false }));
  const flat = new Float32Array(LENSES * 4);
  const st = { orbit: 0, orbitTo: 0, tx: 0, ty: 0, txTo: 0, tyTo: 0, sc: 0, scTo: 0, cu: 0.5, cv: 0.5, z: 1, cuTo: 0.5, cvTo: 0.5, zTo: 1 };
  let box = { x: 0, y: 0, w: 1, h: 1, mw: 0, mh: 0, top: 0 };
  let mal = null; // dit kameran ska, som det begärdes (före gränserna nedan)
  const foot = media.parentElement && media.parentElement.querySelector(".hero-foot"); // raden längst ner i hjälten
  let topPx = 0; // var texten ovanför staden slutar, räknat från ritytans överkant
  let dpr = 1, raf = 0, last = 0, drawn = 0, t = 0, seen = true, dead = false;
  let slow = false, probe = 0, probeMs = 0, dirty = true;

  // Kameran får gå så långt att bilden fortfarande täcker allt av scenen som syns i hjälten. I mobilen är scenen bredare
  // än skärmen, och då kan kameran glida i sidled över hela teckningen. I höjdled håller den sig inom scenen som förut,
  // utom upptill: överkanten är himmel, så där får den gå en bit utanför, och det som syns där är bara vitt.
  const aim = () => {
    const [u, v, z] = mal;
    const x0 = box.mw ? Math.max(0, -box.x / box.w) : 0, x1 = box.mw ? Math.min(1, (box.mw - box.x) / box.w) : 1;
    const lag = (a, b, t, luft = 0) => { const lo = (0.5 - a) / z - luft, hi = 1 - (b - 0.5) / z; return lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, t)); };
    st.zTo = z; st.cuTo = lag(x0, x1, u); st.cvTo = lag(0, 1, v, 0.06);
  };

  const measure = () => {
    const m = media.getBoundingClientRect();
    const s = scene.getBoundingClientRect();
    if (!m.width || !m.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cap = Math.sqrt(2600000 / (m.width * m.height * dpr * dpr)); // tak för antalet bildpunkter
    if (cap < 1) dpr *= cap;
    const w = Math.max(1, Math.round(m.width * dpr));
    const h = Math.max(1, Math.round(m.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const copy = media.parentElement && media.parentElement.querySelector(".hero-copy");
    topPx = copy ? Math.max(0, copy.getBoundingClientRect().bottom - m.top) : 0;
    // scenens ruta i hjälten, hjältens storlek, var texten ovanför slutar och var raden längst ner står (för nålarna)
    const f = foot && foot.getBoundingClientRect();
    box = { x: s.left - m.left, y: s.top - m.top, w: s.width, h: s.height, mw: m.width, mh: m.height, top: topPx,
      foot: f && f.width ? { x0: f.left - m.left, x1: f.right - m.left, y0: f.top - m.top } : null };
    dirty = true; // ny storlek tömmer ritytan, så nästa bild måste ritas
    if (mal) aim(); // det som syns av scenen kan ha ändrats, och med det hur långt kameran får gå
  };

  const draw = () => {
    const px = Math.sin(t * 0.36) * 0.02 * st.orbit + st.tx;
    const py = Math.sin(t * 0.23) * 0.014 * st.orbit + st.ty + st.sc;
    for (let i = 0; i < LENSES; i++) {
      const l = L[i];
      flat[i * 4] = l.u;
      flat[i * 4 + 1] = l.v;
      flat[i * 4 + 2] = l.r;
      flat[i * 4 + 3] = l.a;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(loc.uRes, canvas.width, canvas.height);
    gl.uniform4f(loc.uScene, box.x * dpr, box.y * dpr, box.w * dpr, box.h * dpr);
    gl.uniform2f(loc.uPar, px, py);
    gl.uniform3f(loc.uView, st.cu, st.cv, st.z);
    gl.uniform2f(loc.uTop, (topPx - 8) * dpr, 56 * dpr);
    gl.uniform4fv(loc.uLens, flat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (onFrame) onFrame(px, py, box, st);
  };

  const frame = (now) => {
    raf = 0;
    if (dead || lost) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = false;
    const ease = (cur, to, k) => {
      if (cur === to) return to;
      const n = cur + (to - cur) * (1 - Math.exp(-dt * k));
      if (Math.abs(to - n) < 0.0004) return to;
      moving = true;
      return n;
    };
    st.tx = ease(st.tx, st.txTo, 3);
    st.ty = ease(st.ty, st.tyTo, 3);
    st.sc = ease(st.sc, st.scTo, 8);
    // flygningen är långsam: några sekunder mellan två ställen
    st.cu = ease(st.cu, st.cuTo, 0.55);
    st.cv = ease(st.cv, st.cvTo, 0.55);
    st.z = ease(st.z, st.zTo, 0.45);
    for (const l of L) {
      l.r = ease(l.r, l.tr, l.tr > l.r ? 3.2 : 4.4);
      l.a = ease(l.a, l.ta, 5);
      if (l.follow) { l.u = ease(l.u, l.tu, 9); l.v = ease(l.v, l.tv, 9); }
    }
    const lively = moving; // något annat än den långsamma kameran rör sig
    st.orbit = ease(st.orbit, slow ? 0 : st.orbitTo, 1.1);
    if (st.orbit > 0) { t += dt; if (st.orbitTo > 0 && !slow) moving = true; }
    // Kameran ensam klarar sig på ungefär 30 bilder i sekunden. Det sparar batteri.
    if (dirty || lively || now - drawn > 30) {
      const t0 = performance.now();
      draw();
      drawn = now;
      dirty = false;
      if (!slow && probe < 40) {
        gl.finish();
        probeMs += performance.now() - t0;
        if (++probe === 40 && probeMs / 40 > 28) { slow = true; canvas.dataset.lugn = "1"; }
      }
    }
    if (moving && seen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (raf || dead || lost || !seen || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(() => { measure(); kick(); });
  ro.observe(media);
  ro.observe(scene);
  if (foot) ro.observe(foot);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; kick(); }, { rootMargin: "80px" });
  io.observe(media);
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e) => { e.preventDefault(); lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; };
  const onBack = () => { try { lost = !setup(); } catch (e) { lost = true; } kick(); };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onBack);

  measure();
  draw();

  return {
    depthAt,
    // sätt en lins. follow = glid mjukt till nya läget (muspekaren), annars flyttas den direkt
    lens(i, u, v, r, a = 1, follow = false) {
      const l = L[i];
      if (!l) return;
      if (!follow || l.a < 0.02) { l.u = u; l.v = v; }
      l.tu = u; l.tv = v; l.tr = r; l.ta = a; l.follow = follow;
      kick();
    },
    fade(i) { if (L[i]) { L[i].ta = 0; kick(); } },
    orbit(on) { st.orbitTo = on ? 1 : 0; kick(); },
    tilt(x, y) { st.txTo = x; st.tyTo = y; kick(); },
    scroll(y) { st.scTo = y; kick(); },
    // flyg mot ett ställe i staden (andelar av stadsbilden) med en viss zoom
    fly(u, v, z = 1) { mal = [u, v, z]; aim(); kick(); },
    // ett ställe på skärmen (andelar av stadsbildens ruta) till ett ställe i stadsbilden, med kamerans läge just nu
    toImage(su, sv) { return [st.cu + (su - 0.5) / st.z, st.cv + (sv - 0.5) / st.z]; },
    // hoppa direkt till målet, utan mjuk övergång (för den som bett om mindre rörelse)
    snap() {
      st.orbit = st.orbitTo; st.tx = st.txTo; st.ty = st.tyTo; st.sc = st.scTo; st.cu = st.cuTo; st.cv = st.cvTo; st.z = st.zTo;
      for (const l of L) { l.r = l.tr; l.a = l.ta; l.u = l.tu; l.v = l.tv; }
      if (!dead && !lost) draw();
    },
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
      const ext = gl.getExtension("WEBGL_lose_context");
      if (ext) ext.loseContext();
    },
  };
}
