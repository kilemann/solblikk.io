// Solblikk – solverv og jevndøgn, og daglengde gjennom året.
// Solverv og jevndøgn er når solas tilsynelatende ekliptiske lengde er 0°, 90°, 180° og 270°.
import { sunLongitude, solarPosition } from './sun.js';

const DAY = 86400000;

/** Tidspunktet (Date) for solas ekliptiske lengde = k·90° i året y. k: 0 mars, 1 juni, 2 sept., 3 des. */
export function seasonTime(y, k) {
  const target = k * 90;
  // Omtrentlige datoer; lengden vokser ca. 0,986° per døgn, så ±5 døgn dekker avviket.
  const approx = Date.UTC(y, [2, 5, 8, 11][k], [20, 21, 22, 21][k], 12);
  let a = approx - 5 * DAY, b = approx + 5 * DAY;
  const diff = (t) => ((sunLongitude(new Date(t)) - target + 540) % 360) - 180;   // −180…180, 0 ved målet
  while (b - a > 1000) {
    const m = (a + b) / 2;
    if (diff(m) < 0) a = m; else b = m;
  }
  return new Date((a + b) / 2);
}

const NAMES_N = ['Vårjevndøgn', 'Sommersolverv', 'Høstjevndøgn', 'Vintersolverv'];
const NAMES_S = ['Høstjevndøgn', 'Vintersolverv', 'Vårjevndøgn', 'Sommersolverv'];

/** Navnet på hendelse k, riktig for halvkulen (i sør er årstidene motsatt). */
export const seasonName = (k, lat) => (lat < 0 ? NAMES_S : NAMES_N)[k];

/** Første solverv/jevndøgn som inntreffer etter `from`. */
export function nextSeason(from, lat = 60) {
  const y = from.getUTCFullYear();
  for (const yy of [y, y + 1]) {
    for (let k = 0; k < 4; k++) {
      const time = seasonTime(yy, k);
      if (time > from) return { k, time, name: seasonName(k, lat) };
    }
  }
  return null;
}

/**
 * Daglengde i timer for hver dag i året (flat horisont, sola regnes som oppe når øvre kant
 * er over horisonten, med standard brytning, −0,833°). Indeks 0 = 1. januar.
 * Bruker deklinasjonen ved lokal middag, så beregningen er rask (365 solposisjoner).
 */
export function dayLengthCurve(y, lat, lon) {
  const n = ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
  const out = [];
  const latR = lat * Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const dec = solarPosition(new Date(Date.UTC(y, 0, 1 + i, 12) - (lon / 15) * 3600000), lat, lon).declination * Math.PI / 180;
    const c = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(latR) * Math.sin(dec)) / (Math.cos(latR) * Math.cos(dec));
    out.push(c >= 1 ? 0 : c <= -1 ? 24 : 2 * Math.acos(c) * 180 / Math.PI / 15);
  }
  return out;
}

/**
 * SVG for daglengdekurven. Bredde 360 × høyde 100 (viewBox), x = dag i året, y = timer.
 * `selected` er dag i året (1…n) for valgt dato.
 */
export function dayLengthSvg(curve, selected, { width = 360, height = 100, padX = 30, padTop = 10, padBottom = 14 } = {}) {
  const n = curve.length;
  const lo = Math.floor(Math.min(...curve));
  const hi = Math.max(lo + 1, Math.ceil(Math.max(...curve)));
  const x = (i) => padX + (width - padX - 8) * (i / (n - 1));
  const y = (v) => padTop + (height - padTop - padBottom) * (1 - (v - lo) / (hi - lo));
  const line = curve.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const sel = Math.max(1, Math.min(n, Math.round(selected))) - 1;
  const sx = x(sel), sy = y(curve[sel]);
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Daglengde gjennom året">`
    + `<line class="dl-grid" x1="${padX}" x2="${width - 8}" y1="${y(hi).toFixed(1)}" y2="${y(hi).toFixed(1)}"/>`
    + `<line class="dl-grid" x1="${padX}" x2="${width - 8}" y1="${y(lo).toFixed(1)}" y2="${y(lo).toFixed(1)}"/>`
    + `<text class="dl-axis" x="${padX - 4}" y="${(y(hi) + 4).toFixed(1)}" text-anchor="end">${hi} t</text>`
    + `<text class="dl-axis" x="${padX - 4}" y="${(y(lo) + 4).toFixed(1)}" text-anchor="end">${lo} t</text>`
    + `<path class="dl-line" d="${line}"/>`
    + `<line class="dl-sel" x1="${sx.toFixed(1)}" x2="${sx.toFixed(1)}" y1="${padTop}" y2="${height - padBottom}"/>`
    + `<circle class="dl-dot" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4"/>`
    + `</svg>`;
}

/** Dag i året (1…n) for et klikk på x-posisjon `fx` (0…1) over kurven. */
export function dayFromCurveX(fx, n, { width = 360, padX = 30 } = {}) {
  const px = fx * width;
  const f = (px - padX) / (width - padX - 8);
  return Math.max(1, Math.min(n, Math.round(f * (n - 1)) + 1));
}
