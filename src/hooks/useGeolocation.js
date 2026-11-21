import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haversineKm } from '../../shared/geoMath.js';
import { reverseGeocode } from '../services/openMeteo.js';

export const FALLBACK_ORIGIN = {
  lat: 12.0022,
  lon: 8.592,
  label: 'Kano, Nigeria',
  isFallback: true,
};

const LAST_LOCATION_KEY = 'skyroute:last-location';
const MOVE_THRESHOLD_KM = 2;
const STATUS_RADIUS_KM = 5;
const LOCATION_OPTIONS = { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 };

const FALLBACK_HUBS = {
  'America/New_York': { lat: 40.7128, lon: -74.006, label: 'New York, United States' },
  'America/Los_Angeles': { lat: 34.0522, lon: -118.2437, label: 'Los Angeles, United States' },
  'America/Chicago': { lat: 41.8781, lon: -87.6298, label: 'Chicago, United States' },
  'America/Denver': { lat: 39.7392, lon: -104.9903, label: 'Denver, United States' },
  'America/Toronto': { lat: 43.6532, lon: -79.3832, label: 'Toronto, Canada' },
  'America/Vancouver': { lat: 49.2827, lon: -123.1207, label: 'Vancouver, Canada' },
  'America/Mexico_City': { lat: 19.4326, lon: -99.1332, label: 'Mexico City, Mexico' },
  'America/Sao_Paulo': { lat: -23.5505, lon: -46.6333, label: 'Sao Paulo, Brazil' },
  'America/Argentina/Buenos_Aires': {
    lat: -34.6037,
    lon: -58.3816,
    label: 'Buenos Aires, Argentina',
  },
  'Europe/London': { lat: 51.5072, lon: -0.1276, label: 'London, United Kingdom' },
  'Europe/Paris': { lat: 48.8566, lon: 2.3522, label: 'Paris, France' },
  'Europe/Berlin': { lat: 52.52, lon: 13.405, label: 'Berlin, Germany' },
  'Europe/Madrid': { lat: 40.4168, lon: -3.7038, label: 'Madrid, Spain' },
  'Europe/Moscow': { lat: 55.7558, lon: 37.6173, label: 'Moscow, Russia' },
  'Africa/Lagos': { lat: 9.0765, lon: 7.3986, label: 'Lagos, Nigeria' },
  'Africa/Cairo': { lat: 30.0444, lon: 31.2357, label: 'Cairo, Egypt' },
  'Africa/Nairobi': { lat: -1.2921, lon: 36.8219, label: 'Nairobi, Kenya' },
  'Africa/Johannesburg': { lat: -26.2041, lon: 28.0473, label: 'Johannesburg, South Africa' },
  'Asia/Dubai': { lat: 25.2048, lon: 55.2708, label: 'Dubai, UAE' },
  'Asia/Karachi': { lat: 31.5204, lon: 74.3587, label: 'Karachi, Pakistan' },
  'Asia/Kolkata': { lat: 22.5726, lon: 88.3639, label: 'Kolkata, India' },
  'Asia/Bangkok': { lat: 13.7563, lon: 100.5018, label: 'Bangkok, Thailand' },
  'Asia/Singapore': { lat: 1.3521, lon: 103.8198, label: 'Singapore' },
  'Asia/Jakarta': { lat: -6.2088, lon: 106.8456, label: 'Jakarta, Indonesia' },
  'Asia/Shanghai': { lat: 31.2304, lon: 121.4737, label: 'Shanghai, China' },
  'Asia/Tokyo': { lat: 35.6762, lon: 139.6503, label: 'Tokyo, Japan' },
  'Asia/Manila': { lat: 14.5995, lon: 120.9842, label: 'Manila, Philippines' },
  'Australia/Sydney': { lat: -33.8688, lon: 151.2093, label: 'Sydney, Australia' },
  'Australia/Melbourne': { lat: -37.8136, lon: 144.9631, label: 'Melbourne, Australia' },
  'Australia/Perth': { lat: -31.9505, lon: 115.8605, label: 'Perth, Australia' },
  'Pacific/Auckland': { lat: -36.8485, lon: 174.7633, label: 'Auckland, New Zealand' },
  'Pacific/Fiji': { lat: -18.1416, lon: 178.4419, label: 'Suva, Fiji' },
};

const REGION_HUBS = {
  America: FALLBACK_HUBS['America/New_York'],
  Europe: FALLBACK_HUBS['Europe/London'],
  Africa: FALLBACK_ORIGIN,
  Asia: FALLBACK_HUBS['Asia/Singapore'],
  Australia: FALLBACK_HUBS['Australia/Sydney'],
  Pacific: FALLBACK_HUBS['Pacific/Fiji'],
};

function fallbackOrigin() {
  const env = import.meta.env ?? {};
  const envLat = Number(env.VITE_FALLBACK_LAT);
  const envLon = Number(env.VITE_FALLBACK_LON);
  if (Number.isFinite(envLat) && Number.isFinite(envLon) && env.VITE_FALLBACK_LAT !== undefined) {
    return {
      lat: envLat,
      lon: envLon,
      label: env.VITE_FALLBACK_LABEL ?? coordinateLabel(envLat, envLon),
      isFallback: true,
    };
  }

  let timeZone;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    timeZone = '';
  }
  const hub = FALLBACK_HUBS[timeZone] ?? REGION_HUBS[timeZone.split('/')[0]] ?? FALLBACK_ORIGIN;
  return { ...hub, isFallback: true };
}

function coordinateLabel(lat, lon) {
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

function readLastLocation() {
  try {
    const raw = localStorage.getItem(LAST_LOCATION_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!Number.isFinite(saved.lat) || !Number.isFinite(saved.lon)) return null;
    return {
      lat: saved.lat,
      lon: saved.lon,
      label: saved.label ?? coordinateLabel(saved.lat, saved.lon),
      isFallback: false,
    };
  } catch {
    return null;
  }
}

function saveLastLocation({ lat, lon, label }) {
  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify({ lat, lon, label }));
  } catch {
    return;
  }
}

export function useGeolocation({ onLeaveArea } = {}) {
  const cachedOrigin = useMemo(() => readLastLocation(), []);
  const [origin, setOrigin] = useState(cachedOrigin);
  const [isLocating, setIsLocating] = useState(!cachedOrigin);
  const lastPositionRef = useRef(null);
  const lastCleanupRef = useRef(
    cachedOrigin ? { lat: cachedOrigin.lat, lon: cachedOrigin.lon } : null,
  );
  const cachedRef = useRef(cachedOrigin);

  const checkLeaveArea = useCallback(
    (lat, lon) => {
      const base = lastCleanupRef.current;
      if (!base) {
        lastCleanupRef.current = { lat, lon };
        return;
      }
      if (haversineKm(base.lat, base.lon, lat, lon) >= STATUS_RADIUS_KM) {
        lastCleanupRef.current = { lat, lon };
        onLeaveArea?.({ lat, lon });
      }
    },
    [onLeaveArea],
  );

  useEffect(() => {
    let active = true;
    let geocodeToken = 0;
    let watchId = null;

    function commitPosition({ latitude, longitude }) {
      if (!active) return;
      const lat = latitude;
      const lon = longitude;
      const previous = lastPositionRef.current;
      if (previous && haversineKm(previous.lat, previous.lon, lat, lon) < MOVE_THRESHOLD_KM) return;

      lastPositionRef.current = { lat, lon };
      checkLeaveArea(lat, lon);

      const cached = cachedRef.current;
      const nearCached =
        cached && haversineKm(cached.lat, cached.lon, lat, lon) < MOVE_THRESHOLD_KM;
      cachedRef.current = null;

      const next = {
        lat,
        lon,
        label: nearCached ? cached.label : coordinateLabel(lat, lon),
        isFallback: false,
      };
      setOrigin(next);
      setIsLocating(false);
      saveLastLocation(next);

      const token = (geocodeToken += 1);
      reverseGeocode(lat, lon)
        .then((place) => {
          if (active && token === geocodeToken && place?.label) {
            setOrigin((current) => ({ ...current, label: place.label }));
            saveLastLocation({ ...next, label: place.label });
          }
        })
        .catch(() => {});
    }

    function startWatching() {
      if (watchId !== null || !navigator.geolocation?.watchPosition) return;
      watchId = navigator.geolocation.watchPosition(commitPosition, () => {}, LOCATION_OPTIONS);
    }

    function useFallback() {
      if (!active) return;
      setOrigin((current) => current ?? fallbackOrigin());
      setIsLocating(false);
    }

    if (!navigator.geolocation) {
      useFallback();
      return () => {
        active = false;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        commitPosition(position);
        startWatching();
      },
      () => {
        useFallback();
        startWatching();
      },
      LOCATION_OPTIONS,
    );

    return () => {
      active = false;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    };
  }, [checkLeaveArea]);

  const setManualOrigin = useCallback(
    (place) => {
      const lat = place.latitude ?? place.lat;
      const lon = place.longitude ?? place.lon;
      lastPositionRef.current = { lat, lon };
      checkLeaveArea(lat, lon);
      const next = {
        lat,
        lon,
        label: place.label ?? place.name ?? coordinateLabel(lat, lon),
        isFallback: false,
      };
      setOrigin(next);
      setIsLocating(false);
      saveLastLocation(next);
    },
    [checkLeaveArea],
  );

  return { origin, isLocating, setManualOrigin };
}
