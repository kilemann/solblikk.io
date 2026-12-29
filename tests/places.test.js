// Stedssøk: bylista og tolking av svar fra Kartverkets stedsnavn-API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, norm, searchCities, parseStedsnavn, searchStedsnavn, mergePlaces, STEDSNAVN_URL } from '../js/places.js';

test('bylista har bare norske steder med gyldige koordinater', () => {
  assert.ok(CITIES.length > 60);
  for (const [name, region, lat, lon] of CITIES) {
    assert.ok(name && region, name);
    assert.ok(lat > 57 && lat < 81 && lon > 4 && lon < 32, `${name} ligger utenfor Norge`);
  }
});

test('norm: æ, ø, å og store bokstaver', () => {
  assert.equal(norm('Tromsø'), 'tromso');
  assert.equal(norm('  Ålesund '), 'alesund');
  assert.equal(norm('Ærøy'), 'aeroy');
});

test('searchCities: «tromso» finner Tromsø, treff som begynner med søket kommer først', () => {
  assert.equal(searchCities('tromso')[0].name, 'Tromsø');
  const r = searchCities('kri').map((c) => c.name);
  assert.deepEqual(r.slice(0, 2), ['Kristiansand', 'Kristiansund']);
  assert.deepEqual(searchCities(''), []);
  assert.deepEqual(searchCities('xyzxyz'), []);
});

test('searchCities: region teller også («agder» gir byer i Agder)', () => {
  const names = searchCities('agder', 20).map((c) => c.name);
  assert.ok(names.includes('Kristiansand') && names.includes('Arendal'));
});

const SVAR = {
  navn: [
    { stedsnavn: [{ skrivemåte: 'Gaustatoppen' }], navneobjekttype: 'Fjell', kommuner: [{ kommunenavn: 'Tinn' }],
      representasjonspunkt: { 'øst': 8.6393, nord: 59.8537 } },
    { stedsnavn: [{ skrivemåte: 'Uten punkt' }], navneobjekttype: 'Fjell' },
    { navneobjekttype: 'Fjell', representasjonspunkt: { 'øst': 1, nord: 2 } },
  ],
};

test('parseStedsnavn: navn, type og kommune, og hopper over rader uten navn eller punkt', () => {
  const r = parseStedsnavn(SVAR);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0], { name: 'Gaustatoppen', region: 'Fjell, Tinn', lat: 59.8537, lon: 8.6393, kind: 'sted' });
  assert.deepEqual(parseStedsnavn(null), []);
  assert.deepEqual(parseStedsnavn({ navn: 'feil' }), []);
});

test('searchStedsnavn: bygger riktig adresse og leser svaret', async () => {
  let url;
  const r = await searchStedsnavn('Gausta øst', { fetchFn: async (u) => { url = u; return { ok: true, json: async () => SVAR }; } });
  assert.ok(url.startsWith(`${STEDSNAVN_URL}?sok=Gausta%20%C3%B8st*`), url);
  assert.match(url, /utkoordsys=4326/);
  assert.equal(r[0].name, 'Gaustatoppen');
});

test('searchStedsnavn: kaster ved HTTP-feil så appen kan falle tilbake til bylista', async () => {
  await assert.rejects(searchStedsnavn('x', { fetchFn: async () => ({ ok: false, status: 500 }) }), /HTTP 500/);
});

test('mergePlaces: samme navn på samme sted telles én gang', () => {
  const byer = searchCities('oslo');
  const navn = [{ name: 'Oslo', region: 'Tettsted, Oslo', lat: 59.914, lon: 10.753, kind: 'sted' },
    { name: 'Oslofjorden', region: 'Fjord', lat: 59.5, lon: 10.6, kind: 'sted' }];
  const r = mergePlaces(byer, navn);
  assert.equal(r.filter((p) => p.name === 'Oslo').length, 1);
  assert.ok(r.some((p) => p.name === 'Oslofjorden'));
});
