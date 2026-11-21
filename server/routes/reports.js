import { Router } from 'express';
import { z } from 'zod';
import {
  createReport,
  deleteReportsOutsideRadius,
  listActiveReports,
} from '../services/reportsService.js';
import { hashReporter } from '../utils/reporterHash.js';

const router = Router();

const coordinates = {
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
};

const listSchema = z.object({
  ...coordinates,
  radius_km: z.coerce.number().positive().max(50).default(5),
});

const createSchema = z.object({
  condition: z.enum(['CLEAR', 'RAIN', 'DUST', 'FLOOD', 'WIND']),
  ...coordinates,
  photo_data: z
    .string()
    .max(300_000)
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
});

const leaveSchema = z.object({
  ...coordinates,
  radius_km: z.coerce.number().positive().max(50).default(5),
});

router.get('/reports', async (req, res, next) => {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid lat, lon or radius_km.' });
  }

  try {
    const payload = await listActiveReports(parsed.data);
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
});

router.post('/reports/leave', async (req, res, next) => {
  const parsed = leaveSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid lat, lon or radius_km.' });
  }

  try {
    const result = await deleteReportsOutsideRadius({
      ...parsed.data,
      reporterHash: hashReporter(req),
    });
    return res.status(200).json({ status: 'cleared', ...result });
  } catch (error) {
    return next(error);
  }
});

router.post('/reports', async (req, res, next) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid condition, coordinates or photo.' });
  }

  try {
    const report = await createReport({
      ...parsed.data,
      photoData: parsed.data.photo_data,
      reporterHash: hashReporter(req),
    });
    return res.status(201).json({ status: 'created', report });
  } catch (error) {
    return next(error);
  }
});

export default router;
