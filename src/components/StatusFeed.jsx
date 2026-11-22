import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Camera, Clock, CloudSun } from 'lucide-react';
import { conditionLabel, minutesAgo, minutesLeft, visibleStatuses } from '../utils/statuses.js';

const EMPTY_REPORTS = [];
const CLOCK_TICK_MS = 60_000;

export default function StatusFeed({ reports, onCompose, onOpenStatus, canPost }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const statuses = useMemo(() => visibleStatuses(reports ?? EMPTY_REPORTS), [reports]);

  return (
    <div className="absolute inset-0 z-[900] overflow-y-auto bg-[var(--surface)] pb-20">
      <header className="sticky top-0 z-10 border-b border-slate-200/70 bg-[var(--surface)]/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-[var(--ink)]">Sky Status</h1>
            <p className="text-[11px] text-slate-500">Nearby sky updates, live for 30 minutes.</p>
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
        <div className="mx-auto max-w-xl space-y-3 p-3">
          {statuses.map((report, index) => {
            const ago = minutesAgo(report.created_at, now);
            const left = minutesLeft(report, now);
            const label = conditionLabel(report.condition);

            return (
              <article
                key={report.id}
                aria-label={`Sky status: ${label}`}
                className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white/90 shadow-sm"
              >
                <div className="flex items-center gap-3 px-4 py-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-100 text-sky-700">
                    <CloudSun size={18} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">Sky watcher</p>
                    <p className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock size={10} aria-hidden="true" />
                      <time dateTime={report.created_at}>
                        {ago === 0 ? 'just now' : `${ago}m ago`}
                      </time>
                      {Number.isFinite(report.distance_km) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{report.distance_km} km away</span>
                        </>
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-800">
                    expires in {left}m
                  </span>
                </div>

                <div className="px-4 pb-3">
                  <p className="text-sm font-medium text-slate-800">{label}</p>
                  <p className="text-[11px] text-slate-500">Live ground report from nearby</p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenStatus(index)}
                  aria-label={`Open status: ${label}`}
                  className="block w-full"
                >
                  <img
                    src={report.photo_data}
                    alt={label}
                    className="aspect-[4/3] w-full bg-slate-100 object-cover"
                  />
                </button>

                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <span className="text-[11px] text-slate-500">
                    {left === 0 ? 'No longer visible' : `Visible for ${left} more minutes`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenStatus(index)}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    View status
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
