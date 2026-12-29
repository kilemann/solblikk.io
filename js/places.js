// Solblikk – stedssøk: innebygd byliste (virker uten nett) og Kartverkets stedsnavn-søk.
// Alle steder er i Norge, så klokkeslettene stemmer med telefonens tid. Solblikk viser
// klokkeslett i telefonens tidssone, derfor er byer i andre tidssoner ikke tatt med.

/** [navn, region, bredde, lengde] – fra Himmelurs byliste (norske steder). */
export const CITIES = [
  ["Oslo", "Oslo", 59.913, 10.752],
  ["Bergen", "Vestland", 60.391, 5.322],
  ["Trondheim", "Trøndelag", 63.430, 10.395],
  ["Stavanger", "Rogaland", 58.970, 5.733],
  ["Kristiansand", "Agder", 58.146, 7.996],
  ["Tromsø", "Troms", 69.649, 18.955],
  ["Drammen", "Buskerud", 59.744, 10.205],
  ["Fredrikstad", "Østfold", 59.218, 10.930],
  ["Sandnes", "Rogaland", 58.852, 5.735],
  ["Ålesund", "Møre og Romsdal", 62.472, 6.149],
  ["Bodø", "Nordland", 67.280, 14.405],
  ["Sarpsborg", "Østfold", 59.284, 11.110],
  ["Skien", "Telemark", 59.209, 9.609],
  ["Haugesund", "Rogaland", 59.413, 5.268],
  ["Tønsberg", "Vestfold", 59.267, 10.407],
  ["Moss", "Østfold", 59.434, 10.658],
  ["Porsgrunn", "Telemark", 59.141, 9.656],
  ["Arendal", "Agder", 58.461, 8.772],
  ["Hamar", "Innlandet", 60.794, 11.068],
  ["Larvik", "Vestfold", 59.054, 10.027],
  ["Halden", "Østfold", 59.124, 11.387],
  ["Lillehammer", "Innlandet", 61.115, 10.466],
  ["Molde", "Møre og Romsdal", 62.737, 7.161],
  ["Harstad", "Troms", 68.799, 16.541],
  ["Gjøvik", "Innlandet", 60.795, 10.692],
  ["Kongsberg", "Buskerud", 59.665, 9.650],
  ["Narvik", "Nordland", 68.438, 17.427],
  ["Alta", "Finnmark", 69.969, 23.272],
  ["Hammerfest", "Finnmark", 70.663, 23.682],
  ["Kirkenes", "Finnmark", 69.727, 30.045],
  ["Vadsø", "Finnmark", 70.074, 29.750],
  ["Vardø", "Finnmark", 70.371, 31.110],
  ["Honningsvåg", "Finnmark", 70.982, 25.970],
  ["Lakselv", "Finnmark", 70.051, 24.971],
  ["Karasjok", "Finnmark", 69.472, 25.511],
  ["Kautokeino", "Finnmark", 69.012, 23.041],
  ["Mo i Rana", "Nordland", 66.313, 14.142],
  ["Mosjøen", "Nordland", 65.837, 13.191],
  ["Sandnessjøen", "Nordland", 66.021, 12.632],
  ["Brønnøysund", "Nordland", 65.474, 12.212],
  ["Svolvær", "Nordland", 68.234, 14.568],
  ["Leknes", "Nordland", 68.147, 13.612],
  ["Sortland", "Nordland", 68.696, 15.413],
  ["Finnsnes", "Troms", 69.229, 17.982],
  ["Steinkjer", "Trøndelag", 64.014, 11.495],
  ["Levanger", "Trøndelag", 63.746, 11.300],
  ["Stjørdal", "Trøndelag", 63.470, 10.917],
  ["Namsos", "Trøndelag", 64.466, 11.495],
  ["Røros", "Trøndelag", 62.574, 11.384],
  ["Oppdal", "Trøndelag", 62.594, 9.691],
  ["Kristiansund", "Møre og Romsdal", 63.110, 7.728],
  ["Ørsta", "Møre og Romsdal", 62.199, 6.130],
  ["Førde", "Vestland", 61.452, 5.857],
  ["Florø", "Vestland", 61.600, 5.032],
  ["Sogndal", "Vestland", 61.229, 7.100],
  ["Stryn", "Vestland", 61.903, 6.715],
  ["Voss", "Vestland", 60.628, 6.416],
  ["Odda", "Vestland", 60.069, 6.546],
  ["Leirvik", "Vestland", 59.780, 5.500],
  ["Egersund", "Rogaland", 58.451, 6.002],
  ["Flekkefjord", "Agder", 58.297, 6.663],
  ["Mandal", "Agder", 58.029, 7.461],
  ["Grimstad", "Agder", 58.341, 8.594],
  ["Notodden", "Telemark", 59.560, 9.258],
  ["Elverum", "Innlandet", 60.881, 11.564],
  ["Kongsvinger", "Innlandet", 60.190, 11.998],
  ["Fagernes", "Innlandet", 60.986, 9.232],
  ["Geilo", "Buskerud", 60.534, 8.206],
  ["Hønefoss", "Buskerud", 60.168, 10.257],
  ["Asker", "Akershus", 59.833, 10.433],
  ["Sandvika", "Akershus", 59.889, 10.524],
  ["Lillestrøm", "Akershus", 59.956, 11.050],
  ["Ski", "Akershus", 59.719, 10.836],
  ["Jessheim", "Akershus", 60.142, 11.175],
  ["Horten", "Vestfold", 59.417, 10.483],
  ["Sandefjord", "Vestfold", 59.131, 10.216],
  ["Longyearbyen", "Svalbard", 78.223, 15.647],
];

/** Små bokstaver uten diakritiske tegn, med æ/ø/å → ae/o/a, så «tromso» finner «Tromsø». */
export const norm = (s) => String(s).toLowerCase()
  .replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/å/g, 'a')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Byer som begynner med søket først, deretter de som inneholder det (eller regionen begynner med det). */
export function searchCities(query, limit = 8) {
  const q = norm(query);
  if (!q) return [];
  const a = [], b = [];
  for (const [name, region, lat, lon] of CITIES) {
    const n = norm(name);
    const hit = { name, region, lat, lon, kind: 'by' };
    if (n.startsWith(q)) a.push(hit);
    else if (n.includes(q) || norm(region).startsWith(q)) b.push(hit);
  }
  return [...a, ...b].slice(0, limit);
}

export const STEDSNAVN_URL = 'https://ws.geonorge.no/stedsnavn/v1/navn';

/** Plukker steder ut av svaret fra Kartverkets stedsnavn-API. Tåler manglende felt. */
export function parseStedsnavn(json) {
  const out = [];
  for (const n of Array.isArray(json?.navn) ? json.navn : []) {
    const rp = n?.representasjonspunkt ?? {};
    const lat = rp.nord ?? rp.lat, lon = rp['øst'] ?? rp.ost ?? rp.lon;
    const name = n?.stedsnavn?.[0]?.['skrivemåte'] ?? n?.skrivemåte;
    if (typeof lat !== 'number' || typeof lon !== 'number' || !name) continue;
    const kommune = n?.kommuner?.[0]?.kommunenavn;
    const type = n?.navneobjekttype;
    out.push({ name, region: [type, kommune].filter(Boolean).join(', '), lat, lon, kind: 'sted' });
  }
  return out;
}

/** Søk i Kartverkets stedsnavn. Kaster ved nettfeil; kalleren faller tilbake til bylista. */
export async function searchStedsnavn(query, { fetchFn = globalThis.fetch.bind(globalThis), signal, limit = 8 } = {}) {
  const url = `${STEDSNAVN_URL}?sok=${encodeURIComponent(query.trim())}*&fuzzy=true&utkoordsys=4326&treffPerSide=${limit}&side=1`;
  const res = await fetchFn(url, { signal });
  if (!res.ok) throw new Error(`Stedsnavn-API svarte med HTTP ${res.status}`);
  return parseStedsnavn(await res.json());
}

/** Slår sammen byer og stedsnavn uten dubletter (samme navn innen 5 km). */
export function mergePlaces(cities, names, limit = 10) {
  const out = [...cities];
  for (const p of names) {
    const dup = out.some((c) => norm(c.name) === norm(p.name)
      && Math.hypot(c.lat - p.lat, (c.lon - p.lon) * Math.cos(c.lat * Math.PI / 180)) * 111 < 5);
    if (!dup) out.push(p);
  }
  return out.slice(0, limit);
}
