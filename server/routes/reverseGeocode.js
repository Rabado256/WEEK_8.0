import { Router } from 'express';
import { z } from 'zod';

const router = Router();

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map();

function languageFrom(request) {
  const header = request.headers['accept-language'];
  const raw = Array.isArray(header) ? header[0] : header;
  const match = typeof raw === 'string' ? raw.match(/^([A-Za-z]{2,3})(?:-[A-Za-z0-9]+)?/) : null;
  return match ? match[1].toLowerCase() : 'en';
}

function labelFrom(place) {
  const address = place.address ?? {};
  const parts = [
    address.neighbourhood || address.suburb || address.quarter,
    address.city || address.town || address.village || address.municipality,
    address.admin1 || address.state,
    address.country,
  ].filter(Boolean);
  if (parts.length > 0) return [...new Set(parts)].join(', ');
  return place.display_name?.split(',').slice(0, 2).join(',').trim() || '';
}

router.get('/reverse-geocode', async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid lat or lon.' });

  const { lat, lon } = parsed.data;
  const language = languageFrom(req);
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}:${language}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return res.status(200).json(cached.value);
  }

  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&addressdetails=1` +
      `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'SkyRoute/1.0 (capstone MVP; keyless civic weather tool)',
        'Accept-Language': language,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`Nominatim returned ${response.status}`);

    const place = await response.json();
    const label = labelFrom(place);
    const value = label
      ? { label, isFallback: false }
      : { label: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, isFallback: true };

    cache.set(key, { at: Date.now(), value });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    return res.status(200).json(value);
  } catch {
    return res.status(200).json({
      label: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      isFallback: true,
    });
  }
});

export default router;
