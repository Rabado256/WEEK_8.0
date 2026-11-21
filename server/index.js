import 'dotenv/config';
import app from './app.js';
import { ensureSchema } from './db/migrate.js';
import { pool } from './db/pool.js';

const port = Number(process.env.PORT || 3000);

await ensureSchema();

const server = app.listen(port, () => {
  console.log(`SkyRoute API listening on http://localhost:${port}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
