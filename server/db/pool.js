import pg from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const hostname = new URL(connectionString).hostname;
const isLocal = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname);

export const pool = new pg.Pool({
  connectionString,
  max: 1,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});
