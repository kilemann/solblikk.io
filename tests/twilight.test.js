// Gyllen time og tussmørke. Testene er uavhengige av tidssonen: de sjekker at solhøyden
// ved de returnerte klokkeslettene er riktig, og at rekkefølgen stemmer.
import './tz.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solarPosition } from '../js/sun.js';
import { twilight, altitudeCrossings, pathRuns, LEVELS } from '../js/twilight.js';
import { dayPath } from '../js/sun.js';

const KRS = { lat: 58.1467, lon: 7.9956 };
const TROMSO = { lat: 69.6492, lon: 18.9553 };
const alt = (t, p) => solarPosition(t, p.lat, p.lon).altitude;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} forventet ${b} ± ${tol}, fikk ${a}`);

test('altitudeCrossings: sola står på nøyaktig høyden ved krysningene', () => {
  const c = altitudeCrossings(new Date(2026, 2, 20), KRS.lat, KRS.lon, -6);
  near(alt(c.rise, KRS), -6, 0.01, 'morgen');
  near(alt(c.set, KRS), -6, 0.01, 'kveld');
  assert.ok(c.rise < c.set);
});

test('twilight: grensene ligger i riktig rekkefølge i Kristiansand 20. mars', () => {
  const l = twilight(new Date(2026, 2, 20), KRS.lat, KRS.lon);
  const am = [l.astro.dawn, l.nautical.dawn, l.civil.dawn, l.golden.morning.start, l.golden.morning.end];
  const pm = [l.golden.evening.start, l.golden.evening.end, l.civil.dusk, l.nautical.dusk, l.astro.dusk];
  for (let i = 1; i < am.length; i++) assert.ok(am[i - 1] < am[i], `morgen ${i}`);
  for (let i = 1; i < pm.length; i++) assert.ok(pm[i - 1] < pm[i], `kveld ${i}`);
  assert.ok(am[4] < pm[0], 'morgen slutter før kveld begynner');
});

test('twilight: høydene ved grensene er −18, −12, −6, −4 og +6°', () => {
  const l = twilight(new Date(2026, 2, 20), KRS.lat, KRS.lon);
  near(alt(l.astro.dawn, KRS), LEVELS.astro, 0.01);
  near(alt(l.nautical.dusk, KRS), LEVELS.nautical, 0.01);
  near(alt(l.civil.dawn, KRS), LEVELS.civil, 0.01);
  near(alt(l.golden.morning.start, KRS), LEVELS.goldenLow, 0.01);
  near(alt(l.golden.morning.end, KRS), LEVELS.goldenHigh, 0.01);
  near(alt(l.golden.evening.start, KRS), LEVELS.goldenHigh, 0.01);
  near(alt(l.golden.evening.end, KRS), LEVELS.goldenLow, 0.01);
});

test('twilight: ved jevndøgn er gyllen time på Kristiansand-bredde ca. 1 time', () => {
  const l = twilight(new Date(2026, 2, 20), KRS.lat, KRS.lon);
  const mins = (l.golden.morning.end - l.golden.morning.start) / 60000;
  assert.ok(mins > 55 && mins < 85, `gyllen time varte ${mins} min`);
});

test('twilight: midtsommer i Kristiansand har ikke astronomisk mørke (null)', () => {
  const l = twilight(new Date(2026, 5, 21), KRS.lat, KRS.lon);
  assert.equal(l.astro.dawn, null);
  assert.equal(l.astro.dusk, null);
  assert.ok(l.civil.dawn === null || l.civil.dawn instanceof Date);
});

test('twilight: midnattssol i Tromsø 21. juni – ingen tussmørke, og gyllen time rundt midnatt', () => {
  const l = twilight(new Date(2026, 5, 21), TROMSO.lat, TROMSO.lon);
  assert.equal(l.civil.dawn, null);
  assert.equal(l.nautical.dusk, null);
  // Sola er aldri lavere enn ca. +3°, så gyllen time varer fra døgnskiftet til sola når +6°, og igjen fram til neste døgnskifte.
  assert.equal(l.golden.morning.start.getHours(), 0);
  assert.equal(l.golden.morning.start.getMinutes(), 0);
  near(alt(l.golden.morning.end, TROMSO), 6, 0.01);
  near(alt(l.golden.evening.start, TROMSO), 6, 0.01);
  assert.equal(l.golden.evening.end.getDate(), 22);
});

test('twilight: mørketid i Tromsø 21. des. – sola kommer aldri til +6°', () => {
  const l = twilight(new Date(2026, 11, 21), TROMSO.lat, TROMSO.lon);
  assert.equal(l.golden.morning.end, null);
  assert.equal(l.golden.evening.start, null);
});

test('pathRuns: deler banen i sammenhengende biter i høydeintervallet', () => {
  const path = dayPath(new Date(2026, 2, 20), KRS.lat, KRS.lon, 5);
  const runs = pathRuns(path, -4, 6);
  assert.equal(runs.length, 2, 'en om morgenen og en om kvelden');
  for (const run of runs) for (const p of run) assert.ok(p.altitude >= -4 && p.altitude <= 6);
  assert.ok(runs[0][0].time < runs[1][0].time);
});
