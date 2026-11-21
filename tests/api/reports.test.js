import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../server/app.js';
import { ensureSchema } from '../../server/db/migrate.js';
import { pool } from '../../server/db/pool.js';

const POINT = { lat: 12.0022, lon: 8.592 };
const TEST_PHOTO =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwcJC4nICIsIxwcKDcpLDA1NDQ0Hyc5PTgyPDIzNP/AABEIAAEAAQMBIgACEQEDEQH/xAAUAAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEAMQAAABqAAA//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABB//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPxB//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxB//9k=';

function postReport({ ip = '203.0.113.10', agent = 'skyroute-tests', ...body } = {}) {
  return request(app)
    .post('/api/v1/reports')
    .set('x-forwarded-for', ip)
    .set('User-Agent', agent)
    .send({ condition: 'RAIN', photo_data: TEST_PHOTO, ...POINT, ...body });
}

beforeAll(async () => {
  await ensureSchema();
});

beforeEach(async () => {
  await pool.query('DELETE FROM sky_reports');
});

afterAll(async () => {
  await pool.end();
});

describe('GET /api/v1/health', () => {
  it('reports a healthy service', async () => {
    const response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.timestamp).toBeTruthy();
  });
});

describe('GET /api/v1/reports', () => {
  it('returns an empty payload when nothing is active', async () => {
    const response = await request(app).get('/api/v1/reports').query(POINT);
    expect(response.status).toBe(200);
    expect(response.body.meta.active_count).toBe(0);
    expect(response.body.consensus).toBeNull();
    expect(response.body.reports).toEqual([]);
  });

  it('rejects invalid coordinates and radius', async () => {
    const missingLat = await request(app).get('/api/v1/reports').query({ lon: 8.592 });
    const badRadius = await request(app)
      .get('/api/v1/reports')
      .query({ ...POINT, radius_km: 51 });
    const badNumber = await request(app)
      .get('/api/v1/reports')
      .query({ ...POINT, radius_km: 'many' });

    for (const response of [missingLat, badRadius, badNumber]) {
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid lat, lon or radius_km.');
    }
  });
});

describe('POST /api/v1/reports', () => {
  it('creates a report with a generated id and expiry', async () => {
    const response = await postReport({ condition: 'DUST' });
    expect(response.status).toBe(201);
    expect(response.body.status).toBe('created');
    expect(response.body.report.id).toMatch(/^rep_[A-Za-z0-9_-]{10}$/);
    expect(response.body.report.condition).toBe('DUST');
    expect(response.body.report.photo_data).toBe(TEST_PHOTO);
    const lifetimeMinutes =
      (Date.parse(response.body.report.expires_at) - Date.parse(response.body.report.created_at)) /
      60_000;
    expect(lifetimeMinutes).toBeGreaterThan(29.9);
    expect(lifetimeMinutes).toBeLessThan(30.1);
  });

  it('returns the photo in nearby reports', async () => {
    await postReport({ condition: 'CLEAR' });
    const response = await request(app).get('/api/v1/reports').query(POINT);
    expect(response.body.reports[0].photo_data).toBe(TEST_PHOTO);
    expect(response.body.reports[0].expires_at).toBeTruthy();
  });

  it('rejects invalid condition, coordinates and missing fields', async () => {
    const badCondition = await postReport({ condition: 'SNOW' });
    const badLat = await postReport({ lat: 91 });
    const missingCondition = await postReport({ condition: undefined });
    const missingPhoto = await postReport({ photo_data: undefined });
    const badPhoto = await postReport({ photo_data: 'not-an-image' });

    for (const response of [badCondition, badLat, missingCondition, missingPhoto, badPhoto]) {
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid condition, coordinates or photo.');
    }
  });

  it('enforces the 15 minute cooldown per reporter', async () => {
    const first = await postReport();
    const second = await postReport();
    expect(first.status).toBe(201);
    expect(second.status).toBe(429);
    expect(second.body.error).toBe('Please wait 15 minutes before submitting another report.');
  });

  it('forms two-in-thirty consensus from different reporters', async () => {
    await postReport({ ip: '203.0.113.20' });
    await postReport({ ip: '203.0.113.21' });

    const response = await request(app).get('/api/v1/reports').query(POINT);
    expect(response.body.meta.active_count).toBe(2);
    expect(response.body.consensus).toMatchObject({
      condition: 'RAIN',
      label: 'Raining Now',
      report_count: 2,
    });
  });

  it('forms one-in-twenty consensus but drops stale singletons', async () => {
    await postReport({ condition: 'CLEAR' });
    const recent = await request(app).get('/api/v1/reports').query(POINT);
    expect(recent.body.consensus).toMatchObject({ condition: 'CLEAR', report_count: 1 });

    await pool.query(
      "UPDATE sky_reports SET created_at = NOW() - INTERVAL '25 minutes', expires_at = NOW() + INTERVAL '5 minutes'",
    );
    const stale = await request(app).get('/api/v1/reports').query(POINT);
    expect(stale.body.meta.active_count).toBe(1);
    expect(stale.body.consensus).toBeNull();
  });

  it('deletes the caller status when the caller leaves the area', async () => {
    const kaduna = { lat: 10.5229, lon: 7.4403 };
    await postReport({ ip: '203.0.113.30', agent: 'leaver' });
    await postReport({ ip: '203.0.113.31', agent: 'stayer' });

    const response = await request(app)
      .post('/api/v1/reports/leave')
      .set('x-forwarded-for', '203.0.113.30')
      .set('User-Agent', 'leaver')
      .send(kaduna);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'cleared', deleted_count: 1 });

    const remaining = await request(app).get('/api/v1/reports').query(POINT);
    expect(remaining.body.meta.active_count).toBe(1);
    expect(remaining.body.reports[0].photo_data).toBe(TEST_PHOTO);
  });

  it('keeps the caller status while the caller is still in the area', async () => {
    await postReport({ ip: '203.0.113.40', agent: 'nearby' });

    const response = await request(app)
      .post('/api/v1/reports/leave')
      .set('x-forwarded-for', '203.0.113.40')
      .set('User-Agent', 'nearby')
      .send({ lat: 12.01, lon: 8.6 });

    expect(response.status).toBe(200);
    expect(response.body.deleted_count).toBe(0);
  });

  it('rejects invalid leave-location coordinates', async () => {
    const response = await request(app).post('/api/v1/reports/leave').send({ lat: 95, lon: 8.6 });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid lat, lon or radius_km.');
  });

  it('purges expired reports on read', async () => {
    await pool.query(
      `INSERT INTO sky_reports (id, condition, lat, lon, reporter_hash, created_at, expires_at)
       VALUES ('rep_expired', 'DUST', $1, $2, 'expired-hash', NOW() - INTERVAL '70 minutes', NOW() - INTERVAL '10 minutes')`,
      [POINT.lat, POINT.lon],
    );

    const response = await request(app).get('/api/v1/reports').query(POINT);
    expect(response.body.meta.active_count).toBe(0);
    const remaining = await pool.query('SELECT COUNT(*)::int AS count FROM sky_reports');
    expect(remaining.rows[0].count).toBe(0);
  });
});
