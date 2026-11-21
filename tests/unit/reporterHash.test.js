import { describe, expect, it } from 'vitest';
import { clientIp, hashReporter } from '../../server/utils/reporterHash.js';

function mockReq(headers = {}, ip = '10.0.0.1') {
  return {
    get: (name) => headers[name.toLowerCase()],
    ip,
    socket: { remoteAddress: '10.0.0.2' },
  };
}

const DAY = new Date('2026-06-01T12:00:00.000Z');

describe('clientIp', () => {
  it('prefers the Vercel forwarded header first value', () => {
    const req = mockReq({
      'x-vercel-forwarded-for': ' 203.0.113.7, 10.0.0.5',
      'x-forwarded-for': '198.51.100.2',
    });
    expect(clientIp(req)).toBe('203.0.113.7');
  });

  it('falls back to the standard forwarded header, then socket IP', () => {
    expect(clientIp(mockReq({ 'x-forwarded-for': '198.51.100.9, 10.0.0.1' }))).toBe('198.51.100.9');
    expect(clientIp(mockReq({}, '10.0.0.1'))).toBe('10.0.0.1');
  });
});

describe('hashReporter', () => {
  it('is stable for the same IP, user agent and day', () => {
    const req = mockReq({ 'user-agent': 'skyroute-test' });
    expect(hashReporter(req, DAY)).toBe(hashReporter(req, DAY));
  });

  it('changes when the user agent, IP or day changes', () => {
    const baseline = hashReporter(mockReq({ 'user-agent': 'agent-a' }), DAY);
    expect(hashReporter(mockReq({ 'user-agent': 'agent-b' }), DAY)).not.toBe(baseline);
    expect(hashReporter(mockReq({ 'user-agent': 'agent-a' }, '10.0.0.9'), DAY)).not.toBe(baseline);
    expect(
      hashReporter(mockReq({ 'user-agent': 'agent-a' }), new Date('2026-06-02T00:00:00Z')),
    ).not.toBe(baseline);
  });

  it('hashes the daily salt without storing the raw identity', () => {
    const hash = hashReporter(mockReq({ 'user-agent': 'agent-a' }), DAY);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain('10.0.0.1');
    expect(hash).not.toContain('agent-a');
  });
});
