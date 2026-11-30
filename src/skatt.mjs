// Lön efter skatt, uppskattad ur Skatteverkets skattetabell 32 för 2026 (kolumn 1: lön, under 66 år).
// Helsingborg har 31,68 procent i kommunal skatt, regionskatt och begravningsavgift 2026, vilket ger tabell 32.
// Den som betalar kyrkoavgift, har jämkning eller andra inkomster får ett annat belopp, så det här är en vägledning.
// Skatt per månad vid 8 000, 9 000 ... 80 000 kronor i lön. Hämtat från Skatteverkets öppna data 2026-11-30.
const SKATT = [762,962,1163,1363,1563,1763,1962,2155,2348,2584,2819,3055,3290,3526,3761,3997,4240,4484,4728,4972,5215,5459,5703,5947,6190,6434,6678,6922,7165,7409,7653,7896,8151,8471,8791,9111,9431,9751,10071,10391,10711,11031,11351,11671,11991,12311,12631,12951,13464,13984,14504,15024,15544,16064,16584,17104,17624,18144,18664,19184,19704,20224,20744,21264,21784,22304,22824,23344,23864,24384,24904,25424,25944];
const FRAN = 8000, STEG = 1000;

export function skatt(lon) {
  if (lon <= FRAN) return (SKATT[0] * Math.max(0, lon)) / FRAN;
  const i = (lon - FRAN) / STEG, n = SKATT.length - 1;
  if (i >= n) return SKATT[n] + (lon - (FRAN + n * STEG)) * ((SKATT[n] - SKATT[n - 1]) / STEG);
  const a = Math.floor(i);
  return SKATT[a] + (SKATT[a + 1] - SKATT[a]) * (i - a);
}
export const netto = (lon) => Math.round((lon - skatt(lon)) / 100) * 100;
