const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_PREFIX = 'skyroute:decision:';
const CACHE_TTL_MS = 30 * 60 * 1000;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function fetchJson(url, { timeoutMs = DEFAULT_TIMEOUT_MS, signal, ...init } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([controller.signal, signal]) : controller.signal;

  try {
    const response = await fetch(url, { ...init, signal: combinedSignal });
    if (!response.ok) {
      let detail = '';
      try {
        const body = await response.json();
        detail = body.error ?? '';
      } catch {
        detail = '';
      }
      throw new ApiError(detail || `Request failed with ${response.status}`, response.status);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function pointKey(point) {
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return 'none';
  return `${point.lat.toFixed(4)},${point.lon.toFixed(4)}`;
}

export function decisionCacheKey(origin, destination) {
  return `${CACHE_PREFIX}${pointKey(origin)}:${pointKey(destination)}`;
}

export function readCachedDecision(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (Date.now() - cached.cachedAt > CACHE_TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return cached;
  } catch {
    return null;
  }
}

export function writeCachedDecision(key, payload) {
  try {
    localStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), payload }));
  } catch {
    return;
  }
}

export function clearDecisionCaches() {
  try {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(CACHE_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    return;
  }
}

export function freshnessLabel(cachedAt) {
  const minutes = Math.max(0, Math.floor((Date.now() - cachedAt) / 60_000));
  return `Updated ${minutes}m ago • Offline mode`;
}
