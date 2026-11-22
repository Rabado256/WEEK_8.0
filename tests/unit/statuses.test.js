import { describe, expect, it } from 'vitest';
import {
  conditionLabel,
  minutesAgo,
  minutesLeft,
  visibleStatuses,
} from '../../src/utils/statuses.js';

const NOW = Date.parse('2026-06-01T12:00:00Z');

describe('status helpers', () => {
  const reports = [
    {
      id: 'old',
      condition: 'CLEAR',
      created_at: '2026-06-01T11:00:00Z',
      photo_data: 'data:image/jpeg;base64,old',
    },
    {
      id: 'new',
      condition: 'RAIN',
      created_at: '2026-06-01T11:55:00Z',
      photo_data: 'data:image/jpeg;base64,new',
    },
    {
      id: 'no-photo',
      condition: 'DUST',
      created_at: '2026-06-01T11:58:00Z',
      photo_data: null,
    },
  ];

  it('keeps only photo reports in newest-first order', () => {
    expect(visibleStatuses(reports).map(({ id }) => id)).toEqual(['new', 'old']);
  });

  it('returns shared condition labels with a safe fallback', () => {
    expect(conditionLabel('RAIN')).toBe('Raining Now');
    expect(conditionLabel('HAIL')).toBe('HAIL');
  });

  it('computes relative time and expiry, including the 30-minute default', () => {
    expect(minutesAgo('2026-06-01T11:58:00Z', NOW)).toBe(2);
    expect(minutesAgo(null, NOW)).toBe(0);
    expect(minutesLeft({ created_at: '2026-06-01T11:45:00Z' }, NOW)).toBe(15);
    expect(minutesLeft({ created_at: '2026-06-01T11:30:00Z' }, NOW)).toBe(0);
  });
});
