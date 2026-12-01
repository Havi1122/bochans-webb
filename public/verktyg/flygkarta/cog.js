// cog.js: läser ett flygfoto i formatet Cloud Optimized GeoTIFF bit för bit över nätet, utan bibliotek.
// Klarar det Lantmäteriet levererar: rutindelad TIFF (vanlig eller BigTIFF) med Deflate, 8 bitar per kanal och översikter.
//
//   const fil = await oppna(url, hamta, lager)      hamta(url, från, till) -> ArrayBuffer, lager = { las(nyckel), spara(nyckel, bytes) } eller null
//   fil.sidor[i]                                    en upplösning: bredd, hojd, rutaB, rutaH, kanaler ...
//   await fil.fonster(i, x0, y0, b, h, ut, utB, dx, dy)   kopierar bildpunkter (RGB) till ut, tre byte per punkt

const STORLEK = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4, 0, 0, 8, 8, 8];
const HUVUD = 262144;

async function packaUpp(u8, komp) {
  if (komp === 1) return u8;
  if (komp === 8 || komp === 32946) return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  throw new Error("Filen är packad på ett sätt som verktyget inte kan läsa (komprimering " + komp + ")");
}

export async function oppna(url, hamta, lager) {
  const bitar = []; // delar av filen som redan är hämtade: [{ start, buf }]
  const las = async (start, langd) => {
    for (const b of bitar) if (start >= b.start && start + langd <= b.start + b.buf.byteLength) return new DataView(b.buf, start - b.start, langd);
    const n = Math.max(langd, start === 0 ? HUVUD : 65536), nyckel = `${url}#h${start}+${n}`;
    let buf = lager ? await lager.las(nyckel) : null;
    if (!buf) { buf = await hamta(url, start, start + n - 1); if (lager) await lager.spara(nyckel, buf); }
    if (buf.byteLength < langd) throw new Error(`Filen tog slut: ville läsa ${langd} byte från ${start}`);
    bitar.push({ start, buf });
    return new DataView(buf, 0, langd);
  };
  const h = await las(0, 16);
  const ordn = h.getUint16(0, false), le = ordn === 0x4949;
  if (!le && ordn !== 0x4d4d) throw new Error("Det som kom tillbaka är inte en TIFF-fil");
  const magi = h.getUint16(2, le), stor = magi === 43;
  if (magi !== 42 && !stor) throw new Error("Okänd TIFF-variant (" + magi + ")");
  const u64 = (d, o) => Number(d.getBigUint64(o, le));
  let off = stor ? u64(h, 8) : h.getUint32(4, le);
  const sidor = [];
  const varden = async (t) => {
    if (!t) return null;
    const s = STORLEK[t.typ] || 1, d = await las(t.pos, s * t.antal), ut = new Array(t.antal);
    for (let i = 0; i < t.antal; i++) {
      const o = i * s;
      ut[i] = t.typ === 3 ? d.getUint16(o, le) : t.typ === 4 || t.typ === 13 ? d.getUint32(o, le) : t.typ === 16 || t.typ === 18 ? u64(d, o) : t.typ === 12 ? d.getFloat64(o, le) : t.typ === 11 ? d.getFloat32(o, le) : d.getUint8(o);
    }
    return ut;
  };
  while (off && sidor.length < 40) {
    const n = stor ? u64(await las(off, 8), 0) : (await las(off, 2)).getUint16(0, le);
    const eb = stor ? 20 : 12, hb = stor ? 8 : 2, d = await las(off + hb, n * eb + (stor ? 8 : 4)), tagg = {};
    for (let i = 0; i < n; i++) {
      const o = i * eb, typ = d.getUint16(o + 2, le), antal = stor ? u64(d, o + 4) : d.getUint32(o + 4, le), vo = o + (stor ? 12 : 8);
      const inline = (STORLEK[typ] || 1) * antal <= (stor ? 8 : 4);
      tagg[d.getUint16(o, le)] = { typ, antal, pos: inline ? off + hb + vo : stor ? u64(d, vo) : d.getUint32(vo, le) };
    }
    const en = async (id, std) => { const v = await varden(tagg[id]); return v ? v[0] : std; };
    const s = {
      bredd: await en(256), hojd: await en(257), bitar: await en(258, 8), komp: await en(259, 1), foto: await en(262), kanaler: await en(277, 1), plan: await en(284, 1),
      prediktor: await en(317, 1), rutaB: await en(322), rutaH: await en(323), del: await en(254, 0), tagg,
    };
    if (s.rutaB && s.bredd) { s.tvars = Math.ceil(s.bredd / s.rutaB); s.nedat = Math.ceil(s.hojd / s.rutaH); sidor.push(s); }
    off = stor ? u64(d, n * eb) : d.getUint32(n * eb, le);
  }
  if (!sidor.length) throw new Error("Filen är inte rutindelad, så den går inte att läsa bit för bit");
  // Masker (genomskinlighet) ligger som egna sidor med en kanal. De behövs inte här.
  const bilder = sidor.filter((s) => s.kanaler >= 3 && !(s.del & 4));
  if (!bilder.length) throw new Error("Hittar ingen färgbild i filen");

  const tabell = async (s) => { if (!s.lagen) { s.lagen = await varden(s.tagg[324]); s.langder = await varden(s.tagg[325]); } };
  const avkoda = async (s, u8) => {
    const b = await packaUpp(u8, s.komp), kan = s.plan === 2 ? 1 : s.kanaler;
    if (s.bitar !== 8) throw new Error("Bilden har " + s.bitar + " bitar per kanal. Verktyget läser bara 8.");
    if (s.prediktor === 2) {
      const rad = s.rutaB * kan;
      for (let y = 0; y < s.rutaH; y++) { let o = y * rad + kan; for (let i = kan; i < rad; i++, o++) b[o] = (b[o] + b[o - kan]) & 255; }
    } else if (s.prediktor !== 1) throw new Error("Okänd prediktor " + s.prediktor);
    return b;
  };
  // Hämtar flera rutor på en gång. Rutor som ligger intill varandra i filen hämtas i samma fråga.
  const rutor = async (s, index) => {
    await tabell(s);
    const ut = new Map(), saknas = [];
    for (const i of index) {
      if (!s.langder[i]) { ut.set(i, null); continue; } // tom ruta
      const sparad = lager ? await lager.las(`${url}#r${sidor.indexOf(s)}/${i}`) : null;
      if (sparad) ut.set(i, new Uint8Array(sparad)); else saknas.push(i);
    }
    saknas.sort((a, b) => s.lagen[a] - s.lagen[b]);
    const lopp = [];
    for (const i of saknas) {
      const sist = lopp[lopp.length - 1], a = s.lagen[i], b = a + s.langder[i];
      if (sist && a - sist.slut <= 32768 && b - sist.start <= 24e6) { sist.slut = b; sist.rutor.push(i); } else lopp.push({ start: a, slut: b, rutor: [i] });
    }
    await Promise.all(lopp.map(async (l) => {
      const buf = await hamta(url, l.start, l.slut - 1);
      if (buf.byteLength < l.slut - l.start) throw new Error("Lantmäteriets server skickade färre byte än begärt");
      for (const i of l.rutor) {
        const bit = new Uint8Array(buf, s.lagen[i] - l.start, s.langder[i]).slice();
        if (lager) await lager.spara(`${url}#r${sidor.indexOf(s)}/${i}`, bit.buffer);
        ut.set(i, bit);
      }
    }));
    return ut;
  };
  // Kopierar fönstret [x0, x0+b) x [y0, y0+h) ur en sida till ut (RGB, tre byte per punkt), med början på (dx, dy) i ut som är utB bred.
  const fonster = async (nr, x0, y0, b, h, ut, utB, dx, dy) => {
    const s = bilder[nr];
    const xa = Math.max(0, x0), ya = Math.max(0, y0), xb = Math.min(s.bredd, x0 + b), yb = Math.min(s.hojd, y0 + h);
    if (xa >= xb || ya >= yb) return 0;
    const t0 = Math.floor(xa / s.rutaB), t1 = Math.floor((xb - 1) / s.rutaB), u0 = Math.floor(ya / s.rutaH), u1 = Math.floor((yb - 1) / s.rutaH), per = s.tvars * s.nedat, index = [];
    for (let u = u0; u <= u1; u++) for (let t = t0; t <= t1; t++) { const i = u * s.tvars + t; if (s.plan === 2) index.push(i, i + per, i + 2 * per); else index.push(i); }
    const packade = await rutor(s, index);
    await Promise.all([...new Set(index.filter((i) => i < per))].map(async (i) => {
      const t = i % s.tvars, u = Math.floor(i / s.tvars);
      const px0 = Math.max(xa, t * s.rutaB), px1 = Math.min(xb, (t + 1) * s.rutaB), py0 = Math.max(ya, u * s.rutaH), py1 = Math.min(yb, (u + 1) * s.rutaH);
      if (s.plan === 2) {
        const p = await Promise.all([0, 1, 2].map(async (k) => { const r = packade.get(i + k * per); return r ? avkoda(s, r) : null; }));
        for (let y = py0; y < py1; y++) {
          let o = ((y - y0 + dy) * utB + (px0 - x0 + dx)) * 3, q = (y - u * s.rutaH) * s.rutaB + (px0 - t * s.rutaB);
          for (let x = px0; x < px1; x++, o += 3, q++) { ut[o] = p[0] ? p[0][q] : 255; ut[o + 1] = p[1] ? p[1][q] : 255; ut[o + 2] = p[2] ? p[2][q] : 255; }
        }
      } else {
        const r = packade.get(i), p = r ? await avkoda(s, r) : null, k = s.kanaler;
        for (let y = py0; y < py1; y++) {
          let o = ((y - y0 + dy) * utB + (px0 - x0 + dx)) * 3, q = ((y - u * s.rutaH) * s.rutaB + (px0 - t * s.rutaB)) * k;
          if (p) for (let x = px0; x < px1; x++, o += 3, q += k) { ut[o] = p[q]; ut[o + 1] = p[q + 1]; ut[o + 2] = p[q + 2]; }
          else for (let x = px0; x < px1; x++, o += 3) ut[o] = ut[o + 1] = ut[o + 2] = 255;
        }
      }
    }));
    return (xb - xa) * (yb - ya);
  };
  return {
    url, sidor: bilder, stor, fonster,
    beskriv: () => `${stor ? "BigTIFF" : "TIFF"}, ` + bilder.map((s) => `${s.bredd}x${s.hojd}`).join(" > ") + `, rutor ${bilder[0].rutaB}x${bilder[0].rutaH}, ${bilder[0].kanaler} kanaler, ${bilder[0].bitar} bitar, ` +
      `komprimering ${bilder[0].komp}${bilder[0].prediktor === 2 ? " med prediktor" : ""}${bilder[0].plan === 2 ? ", kanalerna var för sig" : ""}`,
  };
}
