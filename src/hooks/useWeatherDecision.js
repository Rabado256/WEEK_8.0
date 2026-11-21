import { useCallback, useEffect, useRef, useState } from 'react';
import { haversineKm } from '../../shared/geoMath.js';
import { fetchAirQuality, fetchForecast, fetchNearbyReports } from '../services/openMeteo.js';
import {
  clearDecisionCaches,
  decisionCacheKey,
  freshnessLabel,
  readCachedDecision,
  writeCachedDecision,
} from '../utils/api.js';
import { evaluateVerdict } from '../utils/verdictEngine.js';

const EMPTY_REPORTS = { meta: { active_count: 0 }, consensus: null, reports: [] };
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const INITIAL_STATE = {
  decisionPayload: null,
  isLoading: true,
  errorType: null,
  isOffline: false,
  offlineLabel: null,
  lastUpdated: null,
};

export function useWeatherDecision(origin, destination) {
  const [state, setState] = useState(INITIAL_STATE);
  const [refreshToken, setRefreshToken] = useState(0);
  const lastKeyRef = useRef(null);

  const refresh = useCallback(() => setRefreshToken((token) => token + 1), []);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_INTERVAL_MS);

    const handleVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const handlePageshow = (event) => {
      if (event.persisted) refresh();
    };
    document.addEventListener('visibilitychange', handleVisible);
    window.addEventListener('focus', handleVisible);
    window.addEventListener('pageshow', handlePageshow);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisible);
      window.removeEventListener('focus', handleVisible);
      window.removeEventListener('pageshow', handlePageshow);
    };
  }, [refresh]);

  const clearReports = useCallback(() => {
    clearDecisionCaches();
    setState((current) =>
      current.decisionPayload
        ? {
            ...current,
            decisionPayload: {
              ...current.decisionPayload,
              nearbyReports: [],
              communityConsensus: null,
            },
          }
        : current,
    );
  }, []);

  useEffect(() => {
    if (!origin) return undefined;

    let active = true;
    const abort = new AbortController();
    const key = decisionCacheKey(origin, destination);
    const cached = readCachedDecision(key);
    const isRoute =
      destination && haversineKm(origin.lat, origin.lon, destination.lat, destination.lon) >= 0.5;

    async function load() {
      const sameLocation = lastKeyRef.current === key;
      lastKeyRef.current = key;
      setState((current) => ({
        decisionPayload: cached?.payload ?? (sameLocation ? current.decisionPayload : null),
        isLoading: true,
        errorType: null,
        isOffline: false,
        offlineLabel: null,
        lastUpdated: cached?.cachedAt ?? (sameLocation ? current.lastUpdated : null),
      }));

      try {
        const tasks = [
          fetchForecast(origin.lat, origin.lon, { signal: abort.signal }),
          fetchAirQuality(origin.lat, origin.lon, { signal: abort.signal }),
          fetchNearbyReports(origin.lat, origin.lon, 5, { signal: abort.signal }).catch(
            () => EMPTY_REPORTS,
          ),
        ];
        if (isRoute) {
          tasks.push(fetchForecast(destination.lat, destination.lon, { signal: abort.signal }));
          tasks.push(fetchAirQuality(destination.lat, destination.lon, { signal: abort.signal }));
        }

        const [forecast, air, reports, destForecast, _destAir] = await Promise.all(tasks);
        if (!active) return;

        const payload = evaluateVerdict(forecast, destForecast ?? null, air, reports);
        const lastUpdated = Date.now();
        writeCachedDecision(key, {
          ...payload,
          nearbyReports: payload.nearbyReports?.map(({ photo_data: _photo, ...report }) => report),
        });
        setState({
          decisionPayload: payload,
          isLoading: false,
          errorType: null,
          isOffline: false,
          offlineLabel: null,
          lastUpdated,
        });
      } catch {
        if (!active || abort.signal.aborted) return;
        if (cached) {
          setState({
            decisionPayload: cached.payload,
            isLoading: false,
            errorType: null,
            isOffline: true,
            offlineLabel: freshnessLabel(cached.cachedAt),
            lastUpdated: cached.cachedAt,
          });
        } else {
          setState({
            decisionPayload: null,
            isLoading: false,
            errorType: 'weather',
            isOffline: false,
            offlineLabel: null,
            lastUpdated: null,
          });
        }
      }
    }

    load();
    return () => {
      active = false;
      abort.abort();
    };
  }, [origin, destination, refreshToken]);

  return { ...state, refresh, clearReports };
}
