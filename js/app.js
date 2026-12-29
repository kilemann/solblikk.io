// Solblikk – app
import { VERSION } from './version.js';
import { dayPath, sunEvents, solarPosition } from './sun.js';
import { twilight, pathRuns } from './twilight.js';
import { nextSeason, dayLengthCurve, dayLengthSvg, dayFromCurveX } from './season.js';
import { CITIES, searchCities, searchStedsnavn, mergePlaces } from './places.js';
import { SKINS, applySkin, skinOrDefault, SKIN_KEY } from './skins.js';
import { fetchHorizon, horizonAt, horizonCacheKey, bearingBetween, distanceBetween } from './horizon.js';
import {
  fmtTime, fmtDuration, compassName, fmtDateShort, toDateInput, fromDateInput, fmtDeg,
  dayOfYear, dateFromDayOfYear, daysInYear, monthLengths, sunNowText, timeOnDate,
  fmtRange, fmtWhen, inDays,
} from './format.js';
import { createMapView } from './map-view.js';
import { createCameraView } from './camera-view.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* lagring utilgjengelig */ } },
};

const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const nowMinutes = () => { const n = new Date(); return Math.floor((n.getHours() * 60 + n.getMinutes()) / 5) * 5; };

const state = {
  date: today(),
  minutes: nowMinutes(),
  pos: store.get('pos', { lat: 58.1467, lon: 7.9956, source: 'standard' }),
  horizon: null,
  hzStatus: { kind: 'idle', text: '' },
  landmark: store.get('landmark', null),
  pickLandmark: false,
};
const settings = Object.assign({ headingOffset: 0, calibrated: false, longFov: 65 }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);

let data = null;
let solsticeCache = { key: '', summer: null, winter: null };

function solstices(y, lat, lon) {
  const key = `${y}:${lat.toFixed(5)},${lon.toFixed(5)}`;
  if (solsticeCache.key !== key) {
    solsticeCache = { key, summer: dayPath(new Date(y, 5, 21), lat, lon, 10), winter: dayPath(new Date(y, 11, 21), lat, lon, 10) };
  }
  return solsticeCache;
}

// Dagens bane og opp/ned regnes bare ut på nytt når dato, sted eller terreng endres –
// ikke når bare klokkeslettet flyttes. Da tegner kartet bare sola på nytt.
let dayCache = { date: 0, pos: null, horizon: undefined, path: null, events: null, light: null, golden: null };
function dayData(lat, lon) {
  const c = dayCache;
  if (c.date !== state.date.getTime() || c.pos !== state.pos || c.horizon !== state.horizon) {
    const hz = state.horizon ? (az) => horizonAt(state.horizon, az) : undefined;
    const path = dayPath(state.date, lat, lon, 5);
    dayCache = {
      date: state.date.getTime(), pos: state.pos, horizon: state.horizon,
      path,
      events: sunEvents(state.date, lat, lon, { horizon: hz }),
      light: twilight(state.date, lat, lon),
      golden: pathRuns(path, -4, 6),
    };
  }
  return dayCache;
}

function compute() {
  const { lat, lon } = state.pos;
  const y = state.date.getFullYear();
  const t = timeOnDate(state.date, state.minutes);
  const sp = solarPosition(t, lat, lon);
  const dd = dayData(lat, lon);
  data = {
    pos: state.pos,
    horizon: state.horizon,
    path: dd.path,
    summerPath: solstices(y, lat, lon).summer,
    winterPath: solstices(y, lat, lon).winter,
    events: dd.events,
    light: dd.light,
    golden: dd.golden,
    sunAt: { ...sp, time: t, visible: sp.apparentAltitude + 0.27 > horizonAt(state.horizon, sp.azimuth) },
    landmark: state.landmark,
    landmarkBearing: state.landmark ? bearingBetween(lat, lon, state.landmark.lat, state.landmark.lon) : null,
  };
  renderSheet();
  mapView.update(data);
}

function renderSheet() {
  const d = data, ev = d.events;
  $('dateLabel').textContent = fmtDateShort(state.date);
  $('dateInput').value = toDateInput(state.date);
  $('timeSlider').value = state.minutes;
  $('timeOut').textContent = fmtTime(d.sunAt.time);

  const s = d.sunAt;
  $('sunNow').textContent = sunNowText(s, s.visible);
  renderDaySlider();

  const hasT = !!state.horizon;
  $('rowTerrain').hidden = !hasT;
  const special = { 'polar-day': 'Midnattssol', 'polar-night': 'Mørketid', 'no-sun': 'Ingen sol' };
  if (hasT) {
    $('tRiseT').textContent = ev.sunrise ? fmtTime(ev.sunrise.time) : (special[ev.type] ?? '–');
    $('tSetT').textContent = ev.sunset ? fmtTime(ev.sunset.time) : '–';
  }
  $('tRiseF').textContent = ev.flatSunrise ? fmtTime(ev.flatSunrise.time) : (ev.type === 'polar-night' ? 'Mørketid' : ev.type === 'polar-day' ? 'Midnattssol' : '–');
  $('tSetF').textContent = ev.flatSunset ? fmtTime(ev.flatSunset.time) : '–';
  const r = ev.sunrise ?? ev.flatSunrise, st = ev.sunset ?? ev.flatSunset;
  $('tRiseAz').textContent = r ? `${compassName(r.azimuth)} ${Math.round(r.azimuth)}°` : '–';
  $('tSetAz').textContent = st ? `${compassName(st.azimuth)} ${Math.round(st.azimuth)}°` : '–';
  $('fSunHours').textContent = fmtDuration(ev.sunHours);
  $('fNoon').textContent = fmtTime(ev.noon.time);
  $('fMaxAlt').textContent = fmtDeg(ev.maxAltitude, 1);

  const src = { gps: 'GPS-posisjon', kart: 'Valgt i kartet', standard: 'Kristiansand (standard)', sted: `Sted «${state.pos.name ?? 'valgt'}»` }[state.pos.source] ?? '';
  $('posStatus').textContent = `${src}: ${state.pos.lat.toFixed(5)}, ${state.pos.lon.toFixed(5)}`
    + (state.horizon?.observerElevation != null ? `, ${Math.round(state.horizon.observerElevation)} moh.` : '');
  const hz = $('hzStatus');
  hz.textContent = state.hzStatus.text;
  hz.classList.toggle('warn', state.hzStatus.kind === 'error');

  renderLight(d.light);
  renderSeason();
  renderDayLen();
}

// ---------- Gyllen time og tussmørke ----------
function renderLight(l) {
  $('lGoldenAm').textContent = fmtRange(l.golden.morning.start, l.golden.morning.end);
  $('lGoldenPm').textContent = fmtRange(l.golden.evening.start, l.golden.evening.end);
  for (const [id, k] of [['Civil', 'civil'], ['Naut', 'nautical'], ['Astro', 'astro']]) {
    $(`l${id}Am`).textContent = l[k].dawn ? fmtTime(l[k].dawn) : '–';
    $(`l${id}Pm`).textContent = l[k].dusk ? fmtTime(l[k].dusk) : '–';
  }
}

// ---------- Neste solverv/jevndøgn ----------
let season = null;
function renderSeason() {
  season = nextSeason(state.date, state.pos.lat);
  $('nextSeason').innerHTML = season
    ? `Neste: <b>${season.name}</b> ${fmtWhen(season.time)} (${inDays(state.date, season.time)})`
    : '–';
  $('seasonGo').hidden = !season;
}

// ---------- Daglengde gjennom året ----------
let dayLen = { key: '', curve: null, shown: '' };
function renderDayLen() {
  const y = state.date.getFullYear();
  const { lat, lon } = state.pos;
  const key = `${y}:${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (dayLen.key !== key) dayLen = { key, curve: dayLengthCurve(y, lat, lon), shown: '' };
  const sel = dayOfYear(state.date);
  const shown = `${key}#${sel}`;
  if (dayLen.shown === shown) return;
  dayLen.shown = shown;
  const c = dayLen.curve;
  $('dayLenChart').innerHTML = dayLengthSvg(c, sel);
  const max = Math.max(...c), min = Math.min(...c);
  $('dayLenSub').textContent = `Valgt dag ${fmtDuration(c[sel - 1])} · lengst ${fmtDuration(max)} · kortest ${fmtDuration(min)}`;
}

// ---------- Dagsglider ----------
let monthsYear = null;
function renderDaySlider() {
  const y = state.date.getFullYear();
  const sl = $('daySlider');
  sl.max = daysInYear(y);
  sl.value = dayOfYear(state.date);
  if (monthsYear !== y) {
    monthsYear = y;
    const lens = monthLengths(y);
    const m = $('months');
    m.style.gridTemplateColumns = lens.map((n) => `${n}fr`).join(' ');
    m.innerHTML = 'JFMAMJJASOND'.split('').map((c) => `<span>${c}</span>`).join('');
  }
}

// Glideren tegner på nytt maks én gang per skjermbilde, så den føles rask.
let pending = 0;
function scheduleCompute() {
  if (pending) return;
  pending = requestAnimationFrame(() => { pending = 0; compute(); });
}

// ---------- Terreng ----------
let hzAbort = null;
async function loadHorizon() {
  const { lat, lon } = state.pos;
  const key = horizonCacheKey(lat, lon);
  const cached = store.get(key, null);
  hzAbort?.abort();
  if (cached) {
    state.horizon = cached;
    state.hzStatus = { kind: 'ok', text: 'Terrenghorisont fra Kartverket (lagret).' };
    compute();
    return;
  }
  state.horizon = null;
  state.hzStatus = { kind: 'busy', text: 'Henter terreng fra Kartverket… 0 %' };
  compute();
  const ctrl = new AbortController(); hzAbort = ctrl;
  try {
    const h = await fetchHorizon(lat, lon, {
      signal: ctrl.signal,
      onProgress: (f) => { state.hzStatus.text = `Henter terreng fra Kartverket… ${Math.round(f * 100)} %`; $('hzStatus').textContent = state.hzStatus.text; },
    });
    if (ctrl.signal.aborted) return;
    state.horizon = h;
    store.set(key, h);
    state.hzStatus = { kind: 'ok', text: 'Terrenghorisont fra Kartverket (radius 30 km).' };
  } catch (err) {
    if (ctrl.signal.aborted || err?.name === 'AbortError') return;
    state.horizon = null;
    state.hzStatus = { kind: 'error', text: `Terrengdata kunne ikke hentes (${err.message}). Viser flat horisont.` };
  }
  compute();
}

function setPosition(lat, lon, source, name) {
  // Små GPS-hopp (< 30 m) gir samme horisont – unngå ny nedlasting.
  const hzReady = state.horizon || state.hzStatus.kind === 'busy';
  if (source === 'gps' && hzReady && distanceBetween(lat, lon, state.pos.lat, state.pos.lon) < 30) {
    state.pos = { lat: state.pos.lat, lon: state.pos.lon, source };
    store.set('pos', state.pos);
    compute();
    return;
  }
  state.pos = name ? { lat, lon, source, name } : { lat, lon, source };
  store.set('pos', state.pos);
  loadHorizon();
}

function locate(center = true) {
  if (!navigator.geolocation) {
    state.hzStatus = { kind: 'error', text: 'Posisjon er ikke tilgjengelig i denne nettleseren.' };
    renderSheet();
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (p) => {
      setPosition(p.coords.latitude, p.coords.longitude, 'gps');
      if (center) mapView.center(p.coords.latitude, p.coords.longitude);
    },
    (err) => {
      $('posStatus').textContent = err.code === 1
        ? 'Posisjonstilgang er avslått. Hold inne i kartet for å velge punkt.'
        : 'Fant ikke posisjonen. Hold inne i kartet for å velge punkt.';
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
  );
}

// ---------- Visninger ----------
const mapView = createMapView($('map'), {
  compassBtn: $('compassBtn'),
  compassNeedle: $('compassNeedle'),
  onLongPress: (lat, lon) => setPosition(lat, lon, 'kart'),
  onTap: (lat, lon) => {
    if (!state.pickLandmark) return;
    state.landmark = { lat, lon };
    store.set('landmark', state.landmark);
    setPickLandmark(false);
    compute();
  },
});

const cameraView = createCameraView({
  video: $('video'), canvas: $('overlay'), hudRead: $('hudRead'), hudWarn: $('hudWarn'), camMsg: $('camMsg'),
  getData: () => data, getSettings: () => settings,
});

function setPickLandmark(on) {
  state.pickLandmark = on;
  $('landmarkBtn').classList.toggle('on', on);
  const hint = $('mapHint');
  hint.classList.toggle('active', on);
  hint.textContent = on
    ? 'Trykk på et tydelig landemerke, f.eks. en fjelltopp, et tårn eller en kirke.'
    : 'Hold inne for å flytte punktet.';
}

function showView(id) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === id));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === id));
  if (id === 'cameraView') cameraView.start(); else { cameraView.stop(); mapView.invalidate(); }
}

// ---------- Hendelser ----------
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.view)));
$('sheetHandle').addEventListener('click', () => $('sheet').classList.toggle('open'));
// Mål arkets sammenslåtte høyde så visningene ikke skjules bak det
new ResizeObserver(() => {
  const sheet = $('sheet');
  if (sheet.classList.contains('open')) return;
  const hpx = Math.round(sheet.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--sheet-h', `${hpx}px`);
  mapView.invalidate();
}).observe($('sheet'));
$('timeSlider').addEventListener('input', (e) => { state.minutes = +e.target.value; scheduleCompute(); });
$('daySlider').addEventListener('input', (e) => {
  state.date = dateFromDayOfYear(state.date.getFullYear(), +e.target.value);
  scheduleCompute();
});
$('dateInput').addEventListener('change', (e) => { if (e.target.value) { state.date = fromDateInput(e.target.value); compute(); } });
const shiftDay = (n) => { state.date = new Date(state.date.getFullYear(), state.date.getMonth(), state.date.getDate() + n); compute(); };
$('prevDay').addEventListener('click', () => shiftDay(-1));
$('nextDay').addEventListener('click', () => shiftDay(1));
$('todayBtn').addEventListener('click', () => { state.date = today(); state.minutes = nowMinutes(); compute(); });
$('locateBtn').addEventListener('click', () => locate(true));
$('seasonGo').addEventListener('click', () => {
  if (!season) return;
  const t = season.time;
  state.date = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  state.minutes = Math.floor((t.getHours() * 60 + t.getMinutes()) / 5) * 5;
  compute();
});
$('dayLenChart').addEventListener('click', (e) => {
  const svg = e.currentTarget.querySelector('svg');
  if (!svg) return;
  const r = svg.getBoundingClientRect();
  state.date = dateFromDayOfYear(state.date.getFullYear(), dayFromCurveX((e.clientX - r.left) / r.width, daysInYear(state.date.getFullYear())));
  compute();
});

// ---------- Stedssøk ----------
const placeUi = { panel: $('placePanel'), input: $('placeInput'), list: $('placeList'), note: $('placeNote') };
let placeAbort = null, placeTimer = 0;
function showPlaces(items, note = '') {
  placeUi.list.innerHTML = '';
  for (const p of items) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span class="pl-name"></span><span class="pl-sub"></span>';
    b.firstChild.textContent = p.name;
    b.lastChild.textContent = p.region;
    b.addEventListener('click', () => choosePlace(p));
    li.append(b);
    placeUi.list.append(li);
  }
  placeUi.note.textContent = note;
  placeUi.note.hidden = !note;
}
function openPlaces(on) {
  placeUi.panel.hidden = !on;
  $('placeBtn').classList.toggle('on', on);
  if (on) { placeUi.input.value = ''; showPlaces(CITIES.slice(0, 6), 'Skriv for å søke i byer og stedsnavn i Norge.'); placeUi.input.focus(); }
  else { placeAbort?.abort(); clearTimeout(placeTimer); }
}
function choosePlace(p) {
  openPlaces(false);
  setPosition(p.lat, p.lon, 'sted', p.name);
  mapView.center(p.lat, p.lon);
}
async function runPlaceSearch(q) {
  const cities = searchCities(q);
  showPlaces(cities, q.length < 2 ? '' : 'Søker i stedsnavn…');
  if (q.length < 2) return;
  placeAbort?.abort();
  const ctrl = new AbortController(); placeAbort = ctrl;
  try {
    const names = await searchStedsnavn(q, { signal: ctrl.signal });
    if (ctrl.signal.aborted) return;
    const all = mergePlaces(cities, names);
    showPlaces(all, all.length ? '' : 'Ingen treff.');
  } catch (err) {
    if (ctrl.signal.aborted || err?.name === 'AbortError') return;
    showPlaces(cities, cities.length ? 'Stedsnavn fra Kartverket er ikke tilgjengelig akkurat nå. Viser bare byer.' : 'Ingen treff. Stedsnavn fra Kartverket er ikke tilgjengelig akkurat nå.');
  }
}
$('placeBtn').addEventListener('click', () => openPlaces(placeUi.panel.hidden));
placeUi.input.addEventListener('input', () => {
  clearTimeout(placeTimer);
  const q = placeUi.input.value.trim();
  if (!q) { showPlaces(CITIES.slice(0, 6), 'Skriv for å søke i byer og stedsnavn i Norge.'); return; }
  placeTimer = setTimeout(() => runPlaceSearch(q), 300);
});
placeUi.input.addEventListener('keydown', (e) => { if (e.key === 'Escape') openPlaces(false); });

// ---------- Skins ----------
function buildSkinMenu() {
  const menu = $('skinMenu');
  const current = skinOrDefault(store.get(SKIN_KEY, null));
  menu.innerHTML = '';
  for (const s of SKINS) {
    const li = document.createElement('li');
    li.setAttribute('role', 'none');
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(s.id === current));
    b.innerHTML = `<span class="skin-dot" style="background:${s.theme}"></span><span></span>`;
    b.lastChild.textContent = s.name;
    b.addEventListener('click', () => { store.set(SKIN_KEY, s.id); applySkin(s.id); buildSkinMenu(); toggleSkinMenu(false); });
    li.append(b);
    menu.append(li);
  }
}
function toggleSkinMenu(on) {
  $('skinMenu').hidden = !on;
  $('skinBtn').setAttribute('aria-expanded', String(on));
  if (on) $('skinMenu').querySelector('[aria-checked="true"]')?.focus();
}
$('skinBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleSkinMenu($('skinMenu').hidden); });
document.addEventListener('click', (e) => { if (!$('skinMenu').hidden && !e.target.closest('.skin-wrap')) toggleSkinMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('skinMenu').hidden) { toggleSkinMenu(false); $('skinBtn').focus(); } });
applySkin(skinOrDefault(store.get(SKIN_KEY, null)));
buildSkinMenu();
$('landmarkBtn').addEventListener('click', () => setPickLandmark(!state.pickLandmark));

// Kalibrering
const dlg = $('calibDialog');
function openCalib() {
  const sunNow = solarPosition(new Date(), state.pos.lat, state.pos.lon);
  const sunUp = sunNow.apparentAltitude > 1;
  $('calSun').disabled = !sunUp;
  $('calSunNote').textContent = sunUp
    ? `Sola står nå i ${Math.round(sunNow.azimuth)}° ${compassName(sunNow.azimuth)}, ${fmtDeg(sunNow.apparentAltitude, 1)} over horisonten.`
    : 'Sola er under horisonten nå. Bruk et kalibreringspunkt.';
  $('calLandmark').disabled = data.landmarkBearing == null;
  $('calLmNote').textContent = data.landmarkBearing == null
    ? 'Velg et landemerke i kartet først (knappen med nålen).'
    : `Landemerket ligger i ${Math.round(data.landmarkBearing)}° ${compassName(data.landmarkBearing)}.`;
  $('fovSlider').value = settings.longFov;
  $('fovOut').textContent = `${settings.longFov}°`;
  dlg.showModal();
}
function applyCalibration(trueAz) {
  settings.headingOffset = cameraView.calibrateTo(trueAz);
  settings.calibrated = true;
  saveSettings();
  dlg.close();
}
$('calibBtn').addEventListener('click', openCalib);
$('calSun').addEventListener('click', () => applyCalibration(solarPosition(new Date(), state.pos.lat, state.pos.lon).azimuth));
$('calLandmark').addEventListener('click', () => applyCalibration(data.landmarkBearing));
$('calReset').addEventListener('click', () => { settings.headingOffset = 0; settings.calibrated = false; saveSettings(); dlg.close(); });
$('fovSlider').addEventListener('input', (e) => { settings.longFov = +e.target.value; $('fovOut').textContent = `${settings.longFov}°`; saveSettings(); });

// ---------- Oppstart ----------
$('version').textContent = `v${VERSION}`;
$('versionTop').textContent = `v${VERSION}`;
mapView.center(state.pos.lat, state.pos.lon);
loadHorizon();
// Et punkt du har valgt selv (i kartet eller med søk) blir stående. GPS brukes ved oppstart bare
// når du ikke har valgt noe selv; siktet i kartet henter posisjonen når du vil.
if (state.pos.source === 'gps' || state.pos.source === 'standard') locate(true);

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
