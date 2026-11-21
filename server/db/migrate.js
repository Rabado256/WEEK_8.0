import { pool } from './pool.js';

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS sky_reports (
    id TEXT PRIMARY KEY,
    condition VARCHAR(16) NOT NULL CHECK (condition IN ('CLEAR', 'RAIN', 'DUST', 'FLOOD', 'WIND')),
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    reporter_hash VARCHAR(64) NOT NULL,
    photo_data TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
  );

  ALTER TABLE sky_reports ADD COLUMN IF NOT EXISTS photo_data TEXT;
  CREATE INDEX IF NOT EXISTS idx_sky_reports_active ON sky_reports (expires_at, lat, lon);
`;

let schemaPromise;

export function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = pool.query(SCHEMA_SQL).catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  return schemaPromise;
}

if (process.argv[1]?.endsWith('migrate.js')) {
  try {
    await ensureSchema();
    console.log('sky_reports schema is ready');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
