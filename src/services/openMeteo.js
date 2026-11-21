import { fetchJson } from '../utils/api.js';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const CURRENT_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'precipitation',
  'weather_code',
  'wind_speed_10m',
].join(',');

const HOURLY_FIELDS = [
  'temperature_2m',
  'precipitation_probability',
  'precipitation',
  'weather_code',
  'uv_index',
].join(',');

const NIGERIAN_STATE_HUBS = [
  ['Abia', 'Umuahia', 5.1222, 7.3667],
  ['Adamawa', 'Yola', 9.2167, 12.4833],
  ['Akwa Ibom', 'Uyo', 5.0377, 7.9122],
  ['Anambra', 'Awka', 6.2101, 7.0734],
  ['Bauchi', 'Bauchi', 10.3158, 9.8442],
  ['Bayelsa', 'Yenagoa', 4.9241, 6.2641],
  ['Benue', 'Makurdi', 7.7322, 8.5391],
  ['Borno', 'Maiduguri', 11.8269, 13.1578],
  ['Cross River', 'Calabar', 4.9517, 8.3252],
  ['Delta', 'Asaba', 6.1984, 6.7292],
  ['Ebonyi', 'Abakaliki', 6.1245, 8.1208],
  ['Edo', 'Benin City', 6.335, 5.6037],
  ['Ekiti', 'Ado-Ekiti', 7.6688, 5.218],
  ['Enugu', 'Enugu', 6.4584, 7.5464],
  ['Federal Capital Territory', 'Abuja', 9.0765, 7.3986],
  ['FCT', 'Abuja', 9.0765, 7.3986],
  ['Gombe', 'Gombe', 10.2897, 11.1511],
  ['Imo', 'Owerri', 5.4844, 7.0345],
  ['Jigawa', 'Dutse', 11.7541, 9.3242],
  ['Kaduna', 'Kaduna', 10.5222, 7.4383],
  ['Kano', 'Kano', 12.0022, 8.592],
  ['Katsina', 'Katsina', 12.9907, 7.601],
  ['Kebbi', 'Birnin Kebbi', 12.4581, 4.1996],
  ['Kogi', 'Lokoja', 7.8021, 6.7406],
  ['Kwara', 'Ilorin', 8.4959, 4.5513],
  ['Lagos', 'Lagos', 6.5244, 3.3792],
  ['Nasarawa', 'Lafia', 8.4916, 8.5184],
  ['Niger', 'Minna', 9.6139, 6.5401],
  ['Ogun', 'Abeokuta', 7.149, 3.3466],
  ['Ondo', 'Akure', 7.2573, 5.2081],
  ['Osun', 'Osogbo', 7.5627, 4.6635],
  ['Oyo', 'Ibadan', 7.3775, 3.947],
  ['Plateau', 'Jos', 9.8965, 8.8583],
  ['Rivers', 'Port Harcourt', 4.8156, 7.0498],
  ['Sokoto', 'Sokoto', 12.0881, 5.2331],
  ['Taraba', 'Jalingo', 8.8667, 11.3667],
  ['Yobe', 'Damaturu', 11.7534, 11.9619],
  ['Zamfara', 'Gusau', 12.1725, 6.6646],
];

function localStateMatches(query) {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  return NIGERIAN_STATE_HUBS.filter(
    ([state, capital]) =>
      state.toLowerCase().includes(needle) || capital.toLowerCase().includes(needle),
  ).map(([state, capital, latitude, longitude]) => ({
    name: capital,
    admin1: `${state} State`,
    country: 'Nigeria',
    latitude,
    longitude,
    isStateExact: state.toLowerCase() === needle,
  }));
}

export function preferredLanguage() {
  try {
    const tag = (navigator.language || 'en').split('-')[0];
    return /^[A-Za-z]{2,3}$/.test(tag) ? tag.toLowerCase() : 'en';
  } catch {
    return 'en';
  }
}

export async function searchLocations(query, { signal, language } = {}) {
  const params = new URLSearchParams({
    name: query,
    count: '5',
    language: language ?? preferredLanguage(),
    format: 'json',
  });
  let results = [];
  try {
    const payload = await fetchJson(`${GEOCODING_URL}?${params}`, { signal });
    results = payload.results ?? [];
  } catch {
    results = [];
  }
  const local = localStateMatches(query).filter(
    (place) =>
      !results.some(
        (result) =>
          result.name?.toLowerCase() === place.name.toLowerCase() &&
          result.country?.toLowerCase() === 'nigeria',
      ),
  );
  const exact = local.filter((place) => place.isStateExact);
  const extra = local.filter((place) => !place.isStateExact);
  return [...exact, ...results, ...extra].slice(0, 5).map((place) => {
    const clean = { ...place };
    delete clean.isStateExact;
    return clean;
  });
}

export async function fetchForecast(lat, lon, { signal } = {}) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: CURRENT_FIELDS,
    hourly: HOURLY_FIELDS,
    forecast_days: '1',
    timezone: 'auto',
  });
  return fetchJson(`${FORECAST_URL}?${params}`, { signal });
}

export async function fetchAirQuality(lat, lon, { signal } = {}) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'pm10,pm2_5,dust,uv_index',
    timezone: 'auto',
  });
  return fetchJson(`${AIR_QUALITY_URL}?${params}`, { signal });
}

export async function fetchNearbyReports(lat, lon, radiusKm = 5, { signal } = {}) {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    radius_km: String(radiusKm),
  });
  return fetchJson(`/api/v1/reports?${params}`, { signal });
}

export async function reverseGeocode(lat, lon, { signal, language } = {}) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon) });
  return fetchJson(`/api/v1/reverse-geocode?${params}`, {
    headers: { 'Accept-Language': language ?? preferredLanguage() },
    signal,
  });
}

export async function leaveLocation(lat, lon, radiusKm = 5, { signal } = {}) {
  return fetchJson('/api/v1/reports/leave', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat, lon, radius_km: radiusKm }),
    signal,
  });
}

export async function submitReport(condition, lat, lon, photoData, { signal } = {}) {
  return fetchJson('/api/v1/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ condition, lat, lon, photo_data: photoData }),
    signal,
  });
}
