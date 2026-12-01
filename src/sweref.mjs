// SWEREF 99 TM, rutnätet som Lantmäteriets flygfoton och flygkartans rutor ligger i.
// Latitud och longitud (WGS 84) blir meter österut (E) och norrut (N). Räknat med Gauss-Krügers formler, utan bibliotek.
const A = 6378137, F = 1 / 298.257222101, K0 = 0.9996, LNG0 = (15 * Math.PI) / 180, FE = 500000;
const E2 = F * (2 - F), N = F / (2 - F), AH = (A / (1 + N)) * (1 + (N * N) / 4 + N ** 4 / 64);
const KA = E2, KB = (5 * E2 ** 2 - E2 ** 3) / 6, KC = (104 * E2 ** 3 - 45 * E2 ** 4) / 120, KD = (1237 * E2 ** 4) / 1260;
const B = [N / 2 - (2 * N ** 2) / 3 + (5 * N ** 3) / 16 + (41 * N ** 4) / 180, (13 * N ** 2) / 48 - (3 * N ** 3) / 5 + (557 * N ** 4) / 1440, (61 * N ** 3) / 240 - (103 * N ** 4) / 140, (49561 * N ** 4) / 161280];

export function sweref(lat, lng) {
  const fi = (lat * Math.PI) / 180, s2 = Math.sin(fi) ** 2;
  const fik = fi - Math.sin(fi) * Math.cos(fi) * (KA + KB * s2 + KC * s2 ** 2 + KD * s2 ** 3), dl = (lng * Math.PI) / 180 - LNG0;
  const xi = Math.atan(Math.tan(fik) / Math.cos(dl)), eta = Math.atanh(Math.cos(fik) * Math.sin(dl));
  let n = xi, e = eta;
  for (let i = 0; i < 4; i++) { n += B[i] * Math.sin(2 * (i + 1) * xi) * Math.cosh(2 * (i + 1) * eta); e += B[i] * Math.cos(2 * (i + 1) * xi) * Math.sinh(2 * (i + 1) * eta); }
  return [K0 * AH * e + FE, K0 * AH * n];
}
