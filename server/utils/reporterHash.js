import { createHash } from 'node:crypto';

export function clientIp(req) {
  const forwarded = req.get('x-vercel-forwarded-for') || req.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function hashReporter(req, now = new Date()) {
  const dailySalt = now.toISOString().slice(0, 10);
  const userAgent = req.get('user-agent') || '';
  return createHash('sha256')
    .update(`${clientIp(req)}|${userAgent}|${dailySalt}`)
    .digest('hex');
}
