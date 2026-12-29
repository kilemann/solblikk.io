// Solverv, jevndøgn og daglengde. Referansetidene er de samme som i Himmelur (60 min toleranse).
import './tz.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seasonTime, nextSeason, seasonName, dayLengthCurve, dayLengthSvg, dayFromCurveX } from '../js/season.js';
import { sunEvents } from '../js/sun.js';

const MIN = 60000;
const utc = (...a) => new Date(Date.UTC(...a));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} forventet ${b} ± ${tol}, fikk ${a}`);
const KRS = { lat: 58.1467, lon: 7.9956 };

test('seasonTime 2026: jevndøgn og solverv på riktig dag og time (UTC)', () => {
  near(+seasonTime(2026, 0), +utc(2026, 2, 20, 14, 46), 60 * MIN, 'mars');
  near(+seasonTime(2026, 1), +utc(2026, 5, 21, 8, 24), 60 * MIN, 'juni');
  near(+seasonTime(2026, 2), +utc(2026, 8, 23, 0, 5), 60 * MIN, 'september');
  near(+seasonTime(2026, 3), +utc(2026, 11, 21, 20, 50), 60 * MIN, 'desember');
});

test('nextSeason: etter 4. november 2026 er neste vintersolverv 21. desember', () => {
  const n = nextSeason(new Date(2026, 10, 4), 58);
  assert.equal(n.k, 3);
  assert.equal(n.name, 'Vintersolverv');
  assert.equal(n.time.getUTCMonth(), 11);
});

test('nextSeason: etter vintersolverv kommer marsjevndøgn i neste år', () => {
  const n = nextSeason(utc(2026, 11, 22), 58);
  assert.equal(n.k, 0);
  assert.equal(n.time.getUTCFullYear(), 2027);
  assert.equal(n.name, 'Vårjevndøgn');
});

test('seasonName: årstidene er motsatt sør for ekvator', () => {
  assert.equal(seasonName(1, 58), 'Sommersolverv');
  assert.equal(seasonName(1, -34), 'Vintersolverv');
  assert.equal(seasonName(0, -34), 'Høstjevndøgn');
});

test('dayLengthCurve: lengde og form i Kristiansand 2026', () => {
  const c = dayLengthCurve(2026, KRS.lat, KRS.lon);
  assert.equal(c.length, 365);
  assert.equal(dayLengthCurve(2028, KRS.lat, KRS.lon).length, 366);
  const max = Math.max(...c), min = Math.min(...c);
  near(max, 18.2, 0.15, 'lengste dag (timer)');
  near(min, 6.4, 0.15, 'korteste dag (timer)');
  assert.ok(c.indexOf(max) > 160 && c.indexOf(max) < 182, 'lengst nær 21. juni');
});

test('dayLengthCurve stemmer med sunEvents (flat horisont) innen 3 min', () => {
  const c = dayLengthCurve(2026, KRS.lat, KRS.lon);
  for (const [m, d] of [[0, 15], [2, 20], [5, 21], [8, 23], [11, 21]]) {
    const ev = sunEvents(new Date(2026, m, d), KRS.lat, KRS.lon);
    const exact = (ev.flatSunset.time - ev.flatSunrise.time) / 3600000;
    const idx = Math.round((Date.UTC(2026, m, d) - Date.UTC(2026, 0, 1)) / 86400000);
    near(c[idx], exact, 3 / 60, `${d}.${m + 1}.`);
  }
});

test('dayLengthCurve: midnattssol (24) og mørketid (0) i Tromsø', () => {
  const c = dayLengthCurve(2026, 69.6492, 18.9553);
  assert.equal(c[Math.round((Date.UTC(2026, 5, 21) - Date.UTC(2026, 0, 1)) / 86400000)], 24);
  assert.equal(c[Math.round((Date.UTC(2026, 11, 21) - Date.UTC(2026, 0, 1)) / 86400000)], 0);
});

test('dayLengthSvg: gyldig svg med kurve og markering for valgt dag', () => {
  const svg = dayLengthSvg(dayLengthCurve(2026, KRS.lat, KRS.lon), 172);
  assert.match(svg, /^<svg viewBox="0 0 360 100"/);
  assert.match(svg, /class="dl-line"/);
  assert.match(svg, /class="dl-sel"/);
  assert.doesNotMatch(svg, /NaN/);
  assert.doesNotMatch(dayLengthSvg(dayLengthCurve(2026, 69.6492, 18.9553), 1), /NaN/);
});

test('dayFromCurveX: venstre og høyre kant gir første og siste dag', () => {
  assert.equal(dayFromCurveX(0, 365), 1);
  assert.equal(dayFromCurveX(1, 365), 365);
  const mid = dayFromCurveX((30 + (360 - 30 - 8) / 2) / 360, 365);
  near(mid, 183, 1);
});
