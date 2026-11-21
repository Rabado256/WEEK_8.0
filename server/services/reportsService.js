import { nanoid } from 'nanoid';
import { pool } from '../db/pool.js';
import { boundingBox, haversineKm } from '../../shared/geoMath.js';

export const CONDITION_LABELS = {
  CLEAR: 'Clear & Calm',
  RAIN: 'Raining Now',
  DUST: 'Heavy Dust / Haze',
  FLOOD: 'Waterlogged / Flooded Road',
  WIND: 'Strong Gusts',
};

const COOLDOWN_MINUTES = 15;
const EXPIRY_MINUTES = 30;
const CONSENSUS_WINDOW_MINUTES = 30;
const RECENT_REPORT_MINUTES = 20;

export class RateLimitError extends Error {
  constructor() {
    super('Please wait 15 minutes before submitting another report.');
    this.name = 'RateLimitError';
  }
}

function toIso(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export async function purgeExpired() {
  await pool.query('DELETE FROM sky_reports WHERE expires_at <= NOW()');
}

export async function createReport({ condition, lat, lon, reporterHash, photoData }) {
  await purgeExpired();

  const cooldown = await pool.query(
    `SELECT created_at FROM sky_reports
     WHERE reporter_hash = $1 AND created_at > NOW() - INTERVAL '${COOLDOWN_MINUTES} minutes'
     ORDER BY created_at DESC LIMIT 1`,
    [reporterHash],
  );
  if (cooldown.rows.length > 0) throw new RateLimitError();

  const id = `rep_${nanoid(10)}`;
  const inserted = await pool.query(
    `INSERT INTO sky_reports (id, condition, lat, lon, reporter_hash, photo_data, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW() + INTERVAL '${EXPIRY_MINUTES} minutes')
     RETURNING created_at, expires_at`,
    [id, condition, lat, lon, reporterHash, photoData],
  );

  return {
    id,
    condition,
    lat,
    lon,
    photo_data: photoData,
    created_at: toIso(inserted.rows[0].created_at),
    expires_at: toIso(inserted.rows[0].expires_at),
  };
}

export async function deleteReportsOutsideRadius({ lat, lon, radiusKm = 5, reporterHash }) {
  await purgeExpired();

  const result = await pool.query(
    `SELECT id, lat, lon FROM sky_reports
     WHERE reporter_hash = $1 AND expires_at > NOW()`,
    [reporterHash],
  );
  const ids = result.rows
    .filter((row) => haversineKm(lat, lon, row.lat, row.lon) > radiusKm)
    .map((row) => row.id);

  if (ids.length === 0) return { deleted_count: 0 };

  await pool.query('DELETE FROM sky_reports WHERE id = ANY($1::text[])', [ids]);
  return { deleted_count: ids.length };
}

function computeConsensus(reports, now) {
  const grouped = new Map();
  for (const report of reports) {
    const entry = grouped.get(report.condition) ?? { count: 0, latest: report.created_at };
    entry.count += 1;
    if (Date.parse(report.created_at) > Date.parse(entry.latest)) entry.latest = report.created_at;
    grouped.set(report.condition, entry);
  }

  const ranked = [...grouped.entries()].sort(
    (a, b) => b[1].count - a[1].count || Date.parse(b[1].latest) - Date.parse(a[1].latest),
  );
  const [topCondition, topEntry] = ranked[0] ?? [];

  if (topEntry?.count >= 2) {
    return {
      condition: topCondition,
      label: CONDITION_LABELS[topCondition],
      report_count: topEntry.count,
      latest_timestamp: topEntry.latest,
    };
  }

  const latest = reports.reduce(
    (newest, report) =>
      !newest || Date.parse(report.created_at) > Date.parse(newest.created_at) ? report : newest,
    null,
  );
  if (latest && now - Date.parse(latest.created_at) <= RECENT_REPORT_MINUTES * 60_000) {
    return {
      condition: latest.condition,
      label: CONDITION_LABELS[latest.condition],
      report_count: 1,
      latest_timestamp: latest.created_at,
    };
  }

  return null;
}

export async function listActiveReports({ lat, lon, radiusKm = 5 }) {
  await purgeExpired();

  const box = boundingBox(lat, lon, radiusKm);
  const longitudeFilter = box.wraps
    ? '(lon BETWEEN $3 AND 180 OR lon BETWEEN -180 AND $4)'
    : 'lon BETWEEN $3 AND $4';
  const result = await pool.query(
    `SELECT id, condition, lat, lon, photo_data, created_at, expires_at FROM sky_reports
     WHERE expires_at > NOW()
       AND lat BETWEEN $1 AND $2
       AND ${longitudeFilter}
     ORDER BY created_at DESC`,
    [box.minLat, box.maxLat, box.minLon, box.maxLon],
  );

  const now = Date.now();
  const reports = result.rows
    .map((row) => {
      const distance = haversineKm(lat, lon, row.lat, row.lon);
      return {
        id: row.id,
        condition: row.condition,
        lat: row.lat,
        lon: row.lon,
        photo_data: row.photo_data,
        distance,
        created_at: toIso(row.created_at),
        expires_at: toIso(row.expires_at),
      };
    })
    .filter(
      (report) =>
        report.distance <= radiusKm &&
        now - Date.parse(report.created_at) <= CONSENSUS_WINDOW_MINUTES * 60_000,
    )
    .map(({ distance, ...report }) => ({ ...report, distance_km: round(distance) }))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  return {
    meta: {
      center: { lat, lon },
      radius_km: radiusKm,
      active_count: reports.length,
    },
    consensus: computeConsensus(reports, now),
    reports,
  };
}
