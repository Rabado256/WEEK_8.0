import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRouter from './routes/health.js';
import reportsRouter from './routes/reports.js';
import reverseGeocodeRouter from './routes/reverseGeocode.js';
import { ensureSchema } from './db/migrate.js';
import { RateLimitError } from './services/reportsService.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN
      ? process.env.CLIENT_ORIGIN.split(',')
          .map((value) => value.trim())
          .filter(Boolean)
      : true,
  }),
);
app.use(express.json({ limit: '1mb' }));

app.use('/api/v1', healthRouter);
app.use('/api/v1/reports', async (_req, _res, next) => {
  try {
    await ensureSchema();
    next();
  } catch (error) {
    next(error);
  }
});
app.use('/api/v1', reportsRouter);
app.use('/api/v1', reverseGeocodeRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((error, _req, res, _next) => {
  if (error instanceof RateLimitError) {
    return res.status(429).json({ error: error.message });
  }
  console.error(error);
  return res.status(500).json({ error: 'Internal server error' });
});

export default app;
