export const CONDITION_LABELS = {
  CLEAR: 'Clear & Calm',
  RAIN: 'Raining Now',
  DUST: 'Heavy Dust / Haze',
  FLOOD: 'Waterlogged / Flooded Road',
  WIND: 'Strong Gusts',
};

export function conditionLabel(condition) {
  return CONDITION_LABELS[condition] ?? condition;
}

export function visibleStatuses(reports) {
  return (reports ?? [])
    .filter((report) => report.photo_data)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function minutesAgo(timestamp, now = Date.now()) {
  const created = Date.parse(timestamp);
  if (!Number.isFinite(created)) return 0;
  return Math.max(0, Math.floor((now - created) / 60_000));
}

export function minutesLeft(report, now = Date.now()) {
  const expiry = report.expires_at
    ? Date.parse(report.expires_at)
    : Date.parse(report.created_at) + 30 * 60_000;
  if (!Number.isFinite(expiry)) return 0;
  return Math.max(0, Math.ceil((expiry - now) / 60_000));
}
