import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearDecisionCaches,
  decisionCacheKey,
  freshnessLabel,
  readCachedDecision,
  writeCachedDecision,
} from '../../src/utils/api.js';

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    get length() {
      return values.size;
    },
    key: (index) => [...values.keys()][index] ?? null,
  };
}

describe('decision cache', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorage());
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('builds a stable rounded key for origin and destination', () => {
    expect(decisionCacheKey({ lat: 12.00224, lon: 8.59196 }, { lat: 13.50001, lon: 9.24999 })).toBe(
      'skyroute:decision:12.0022,8.5920:13.5000,9.2500',
    );
    expect(decisionCacheKey({ lat: 12.0022, lon: 8.592 }, null)).toBe(
      'skyroute:decision:12.0022,8.5920:none',
    );
  });

  it('does not throw for a place with missing coordinates', () => {
    expect(decisionCacheKey({ lat: 12.0022, lon: 8.592 }, { name: 'Nowhere' })).toBe(
      'skyroute:decision:12.0022,8.5920:none',
    );
  });

  it('stores and reads a payload with its timestamp', () => {
    const key = decisionCacheKey({ lat: 12.0022, lon: 8.592 }, null);
    const payload = { verdictText: 'Conditions look clear', moodTheme: 'clear' };
    writeCachedDecision(key, payload);
    expect(readCachedDecision(key)).toEqual({ cachedAt: Date.now(), payload });
  });

  it('keeps cache entries inside the 30 minute TTL', () => {
    const key = decisionCacheKey({ lat: 12.0022, lon: 8.592 }, null);
    writeCachedDecision(key, { verdictText: 'cached' });
    vi.advanceTimersByTime(29 * 60_000);
    expect(readCachedDecision(key)?.payload.verdictText).toBe('cached');
  });

  it('evicts cache entries after the 30 minute TTL', () => {
    const key = decisionCacheKey({ lat: 12.0022, lon: 8.592 }, null);
    writeCachedDecision(key, { verdictText: 'cached' });
    vi.advanceTimersByTime(31 * 60_000);
    expect(readCachedDecision(key)).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('clears decision caches when the user leaves a location', () => {
    const kano = decisionCacheKey({ lat: 12.0022, lon: 8.592 }, null);
    const kaduna = decisionCacheKey({ lat: 10.5229, lon: 7.4403 }, null);
    writeCachedDecision(kano, { verdictText: 'Kano' });
    writeCachedDecision(kaduna, { verdictText: 'Kaduna' });
    localStorage.setItem('unrelated', 'keep');

    clearDecisionCaches();

    expect(readCachedDecision(kano)).toBeNull();
    expect(readCachedDecision(kaduna)).toBeNull();
    expect(localStorage.getItem('unrelated')).toBe('keep');
  });

  it('formats the offline freshness label in minutes', () => {
    expect(freshnessLabel(Date.now() - 5 * 60_000)).toBe('Updated 5m ago • Offline mode');
    expect(freshnessLabel(Date.now() + 60_000)).toBe('Updated 0m ago • Offline mode');
  });
});
