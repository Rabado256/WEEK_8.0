export const CONDITION_META = {
  CLEAR: {
    label: 'Clear & Calm',
    short: 'Clear',
    accent: '#0284c7',
    soft: 'rgba(2, 132, 199, 0.14)',
    glow: 'rgba(56, 189, 248, 0.35)',
    gradient: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
  },
  RAIN: {
    label: 'Raining Now',
    short: 'Rain',
    accent: '#2563eb',
    soft: 'rgba(37, 99, 235, 0.14)',
    glow: 'rgba(96, 165, 250, 0.35)',
    gradient: 'linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)',
  },
  DUST: {
    label: 'Heavy Dust / Haze',
    short: 'Dust',
    accent: '#b45309',
    soft: 'rgba(180, 83, 9, 0.14)',
    glow: 'rgba(251, 191, 36, 0.35)',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
  },
  FLOOD: {
    label: 'Waterlogged / Flooded Road',
    short: 'Flood',
    accent: '#0f766e',
    soft: 'rgba(15, 118, 110, 0.14)',
    glow: 'rgba(45, 212, 191, 0.32)',
    gradient: 'linear-gradient(135deg, #2dd4bf 0%, #0f766e 100%)',
  },
  WIND: {
    label: 'Strong Gusts',
    short: 'Wind',
    accent: '#0891b2',
    soft: 'rgba(8, 145, 178, 0.14)',
    glow: 'rgba(34, 211, 238, 0.32)',
    gradient: 'linear-gradient(135deg, #22d3ee 0%, #0891b2 100%)',
  },
};

export const CONDITION_LABELS = Object.fromEntries(
  Object.entries(CONDITION_META).map(([key, value]) => [key, value.label]),
);

export function conditionMeta(condition) {
  return (
    CONDITION_META[condition] ?? {
      label: condition,
      short: condition,
      accent: '#475569',
      soft: 'rgba(71, 85, 105, 0.14)',
      glow: 'rgba(148, 163, 184, 0.28)',
      gradient: 'linear-gradient(135deg, #94a3b8 0%, #475569 100%)',
    }
  );
}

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
