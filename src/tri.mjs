// Delar en enkel polygon (utan hål) i trianglar med öronklippning.
// p = [x0, y0, x1, y1, ...]. Ger index i punktlistan, tre per triangel. Används både vid bygget och i webbläsaren.
export function trianglar(p) {
  const n = p.length >> 1, ut = [];
  if (n < 3) return ut;
  let a = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) a += p[2 * j] * p[2 * i + 1] - p[2 * i] * p[2 * j + 1];
  const v = [];
  if (a > 0) for (let i = 0; i < n; i++) v.push(i); else for (let i = n - 1; i >= 0; i--) v.push(i); // moturs
  const kors = (o, s, t) => (p[2 * s] - p[2 * o]) * (p[2 * t + 1] - p[2 * o + 1]) - (p[2 * s + 1] - p[2 * o + 1]) * (p[2 * t] - p[2 * o]);
  let vakt = 0;
  while (v.length > 3 && vakt++ < 4 * n) {
    let klippt = false;
    for (let i = 0; i < v.length; i++) {
      const i0 = v[(i + v.length - 1) % v.length], i1 = v[i], i2 = v[(i + 1) % v.length];
      if (kors(i0, i1, i2) <= 1e-9) continue; // inåtvänt hörn eller rak linje: inget öra
      let tom = true;
      for (let k = 0; k < v.length; k++) {
        const q = v[k];
        if (q === i0 || q === i1 || q === i2) continue;
        if (kors(i0, i1, q) >= 0 && kors(i1, i2, q) >= 0 && kors(i2, i0, q) >= 0) { tom = false; break; }
      }
      if (!tom) continue;
      ut.push(i0, i1, i2);
      v.splice(i, 1);
      klippt = true;
      break;
    }
    if (!klippt) { ut.push(v[0], v[1], v[2]); v.splice(1, 1); } // trasig form: klipp ändå, så att det tar slut
  }
  if (v.length === 3) ut.push(v[0], v[1], v[2]);
  return ut;
}

// Polygonens yta med tecken (positiv = moturs när y växer uppåt).
export function yta(p) {
  let a = 0;
  for (let i = 0, n = p.length >> 1, j = n - 1; i < n; j = i++) a += p[2 * j] * p[2 * i + 1] - p[2 * i] * p[2 * j + 1];
  return a / 2;
}
