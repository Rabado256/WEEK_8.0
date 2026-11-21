import { useMemo } from 'react';
import { Camera, Clock } from 'lucide-react';

const EMPTY_REPORTS = [];

const CONDITION_LABELS = {
  CLEAR: 'Clear & Calm',
  RAIN: 'Raining Now',
  DUST: 'Heavy Dust / Haze',
  FLOOD: 'Waterlogged / Flooded Road',
  WIND: 'Strong Gusts',
};

function minutesAgo(timestamp) {
  return Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 60_000));
}

function minutesLeft(report) {
  const expiry = report.expires_at
    ? Date.parse(report.expires_at)
    : Date.parse(report.created_at) + 30 * 60_000;
  return Math.max(0, Math.ceil((expiry - Date.now()) / 60_000));
}

export default function StatusFeed({ reports, onCompose, onOpenStatus, canPost }) {
  const sources = reports ?? EMPTY_REPORTS;
  const statuses = useMemo(
    () =>
      sources
        .filter((report) => report.photo_data)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [sources],
  );

  return (
    <div className="absolute inset-0 z-[900] overflow-y-auto bg-[var(--surface)] pb-20">
      <header className="sticky top-0 z-10 border-b border-slate-200/70 bg-[var(--surface)]/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-[var(--ink)]">Sky Status</h1>
            <p className="text-[11px] text-slate-500">Nearby nature photos, live for 30 minutes.</p>
          </div>
          <button
            type="button"
            disabled={!canPost}
            onClick={onCompose}
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Camera size={14} aria-hidden="true" />
            Post update
          </button>
        </div>
      </header>

      {statuses.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-8 py-24 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-white/70 text-slate-500 shadow">
            <Camera size={24} aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-[var(--ink)]">No statuses nearby yet</h2>
          <p className="mt-1 text-xs text-slate-500">Post the first sky photo for your area.</p>
        </div>
      ) : (
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3 p-3 sm:grid-cols-3">
          {statuses.map((report, index) => (
            <button
              key={report.id}
              type="button"
              onClick={() => onOpenStatus(index)}
              aria-label={`View status from ${minutesAgo(report.created_at)} minutes ago`}
              className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-slate-200 shadow"
            >
              <img
                src={report.photo_data}
                alt={CONDITION_LABELS[report.condition] ?? report.condition}
                className="h-full w-full object-cover transition group-hover:scale-105"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3 pb-3 pt-10 text-left text-white">
                <p className="text-[11px] font-semibold">
                  {CONDITION_LABELS[report.condition] ?? report.condition}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] text-white/80">
                  <Clock size={10} aria-hidden="true" />
                  {minutesAgo(report.created_at) === 0
                    ? 'just now'
                    : `${minutesAgo(report.created_at)}m ago`}{' '}
                  · expires in {minutesLeft(report)}m
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
