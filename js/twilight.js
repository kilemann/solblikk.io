// Solblikk – gyllen time og tussmørke.
// Samme grenser som i Himmelur: borgerlig tussmørke til sola er 6° under horisonten,
// nautisk til 12° og astronomisk til 18°. Gyllen time har ingen offisiell definisjon;
// her er det når sola står mellom 4° under og 6° over horisonten.
// Høyden er sann (geometrisk) høyde for solskiven sin midte.
import { solarPosition } from './sun.js';

const MS_MIN = 60000;

export const LEVELS = { astro: -18, nautical: -12, civil: -6, goldenLow: -4, goldenHigh: 6 };

/**
 * Første gang sola stiger gjennom, og siste gang den synker gjennom, en gitt høyde
 * på en lokal dato. null når sola ikke krysser høyden den dagen (midnattssol, mørketid).
 * @returns {{rise: Date|null, set: Date|null}}
 */
export function altitudeCrossings(day, lat, lon, altitude) {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
  const f = (t) => solarPosition(new Date(t), lat, lon).altitude - altitude;
  let rise = null, set = null;
  let t0 = start, f0 = f(t0);
  for (let t1 = t0 + 2 * MS_MIN; t1 <= end; t1 += 2 * MS_MIN) {
    const f1 = f(t1);
    if ((f0 > 0) !== (f1 > 0)) {
      let a = t0, b = t1, fa = f0;
      while (b - a > 1000) {
        const m = (a + b) / 2, fm = f(m);
        if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m;
      }
      const t = new Date((a + b) / 2);
      if (f1 > 0) { if (!rise) rise = t; } else set = t;
    }
    t0 = t1; f0 = f1;
  }
  return { rise, set };
}

/**
 * Tussmørke og gyllen time for en lokal dato.
 * dawn = morgen (sola stiger gjennom grensen), dusk = kveld (sola synker gjennom den).
 * @returns {{civil:{dawn,dusk}, nautical:{dawn,dusk}, astro:{dawn,dusk},
 *            golden:{morning:{start,end}, evening:{start,end}}}}
 */
export function twilight(day, lat, lon) {
  const at = (alt) => altitudeCrossings(day, lat, lon, alt);
  const pair = (alt) => { const c = at(alt); return { dawn: c.rise, dusk: c.set }; };
  const low = at(LEVELS.goldenLow), high = at(LEVELS.goldenHigh);
  // Står sola allerede i gyllen time ved midnatt (midnattssol), begynner eller slutter den ved døgnskiftet.
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  const inBand = (t) => { const a = solarPosition(t, lat, lon).altitude; return a >= LEVELS.goldenLow && a <= LEVELS.goldenHigh; };
  if (!low.rise && inBand(dayStart)) low.rise = dayStart;
  if (!low.set && inBand(dayEnd)) low.set = dayEnd;
  return {
    civil: pair(LEVELS.civil),
    nautical: pair(LEVELS.nautical),
    astro: pair(LEVELS.astro),
    golden: {
      morning: { start: low.rise, end: high.rise },
      evening: { start: high.set, end: low.set },
    },
  };
}

/** Deler en solbane (dayPath) i sammenhengende biter der sann høyde ligger i [lo, hi]. */
export function pathRuns(path, lo, hi) {
  const runs = [];
  let cur = null;
  for (const p of path) {
    if (p.altitude >= lo && p.altitude <= hi) {
      if (!cur) { cur = []; runs.push(cur); }
      cur.push(p);
    } else cur = null;
  }
  return runs;
}
