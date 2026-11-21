import { describe, expect, it } from 'vitest';
import { boundingBox, haversineKm } from '../../shared/geoMath.js';

describe('haversineKm', () => {
  it('returns zero for identical points', () => {
    expect(haversineKm(12.0022, 8.592, 12.0022, 8.592)).toBe(0);
  });

  it('matches the known longitude degree distance near the equator', () => {
    expect(haversineKm(0, 0, 0, 1)).toBeCloseTo(111.195, 2);
  });

  it('is symmetric', () => {
    const forward = haversineKm(12, 8, 13.5, 9.25);
    const backward = haversineKm(13.5, 9.25, 12, 8);
    expect(forward).toBeCloseTo(backward, 9);
  });
});

describe('boundingBox', () => {
  it('contains the center and expands around it', () => {
    const box = boundingBox(12, 8, 5);
    expect(box.minLat).toBeLessThan(12);
    expect(box.maxLat).toBeGreaterThan(12);
    expect(box.minLon).toBeLessThan(8);
    expect(box.maxLon).toBeGreaterThan(8);
  });

  it('clamps at the poles', () => {
    const north = boundingBox(89.9, 179.9, 50);
    expect(north.maxLat).toBe(90);
    expect(north.maxLon).toBe(180);
    expect(north.wraps).toBe(false);
  });

  it('wraps longitude across the antimeridian', () => {
    const east = boundingBox(-16, 179.9, 50);
    expect(east.wraps).toBe(true);
    expect(east.minLon).toBeGreaterThan(179);
    expect(east.maxLon).toBeLessThan(-179);

    const west = boundingBox(-16, -179.9, 50);
    expect(west.wraps).toBe(true);
    expect(west.minLon).toBeGreaterThan(179);
    expect(west.maxLon).toBeLessThan(-179);
  });
});
