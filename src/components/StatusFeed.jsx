import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Camera, Clock, MapPin, Sparkles } from 'lucide-react';
import { conditionMeta, minutesAgo, minutesLeft, visibleStatuses } from '../utils/statuses.js';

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
    <div className="status-feed absolute inset-0 z-[900] overflow-y-auto pb-24">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.92),transparent_45%),linear-gradient(180deg,rgba(248,250,252,0.98)_0%,rgba(241,245,249,0.96)_100%)]" />
      <div className="pointer-events-none absolute -left-16 top-8 h-48 w-48 rounded-full bg-sky-200/30 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-32 h-56 w-56 rounded-full bg-amber-200/20 blur-3xl" />

      <header className="sticky top-0 z-20 border-b border-white/60 bg-[var(--surface)]/72 px-4 py-4 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 shadow-sm">
              <Sparkles size={11} aria-hidden="true" />
              Live nearby
            </p>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">Sky Status</h1>
            <p className="text-xs text-slate-500">
              Real moments from your area, visible for 30 minutes.
            </p>
          </div>
          <button
            type="button"
            disabled={!canPost}
            onClick={onCompose}
            className="group inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-slate-900/15 transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-white/15">
              <Camera size={13} aria-hidden="true" />
            </span>
            Post update
          </button>
        </div>
      </header>

      {statuses.length === 0 ? (
        <div className="relative mx-auto flex max-w-2xl flex-col items-center px-6 py-20 text-center sm:py-28">
          <div className="grid h-20 w-20 place-items-center rounded-[28px] bg-white/80 text-slate-600 shadow-xl shadow-slate-200/60 ring-1 ring-white">
            <Camera size={30} aria-hidden="true" />
          </div>
          <h2 className="mt-6 text-lg font-semibold text-slate-900">No statuses nearby yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
            The sky is quiet here. Share the first photo status and help people nearby know what it
            really looks like.
          </p>
          <button
            type="button"
            disabled={!canPost}
            onClick={onCompose}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-slate-900 shadow-md ring-1 ring-slate-200/80 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Camera size={15} aria-hidden="true" />
            Post update
          </button>
        </div>
      ) : (
        <div className="relative mx-auto max-w-2xl p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between px-1 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">
            <span>
              {statuses.length} nearby moment{statuses.length === 1 ? '' : 's'}
            </span>
            <span>Tap to open</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {statuses.map((report, index) => {
              const ago = minutesAgo(report.created_at, now);
              const left = minutesLeft(report, now);
              const meta = conditionMeta(report.condition);
              const label = meta.label;

              return (
                <article
                  key={report.id}
                  aria-label={`Sky status: ${label}`}
                  className="group relative overflow-hidden rounded-[28px] bg-slate-900 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.45)] ring-1 ring-white/60 transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_60px_-24px_rgba(15,23,42,0.55)]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenStatus(index)}
                    aria-label={`Open status: ${label}`}
                    className="absolute inset-0 z-10"
                  >
                    <span className="sr-only">View status</span>
                  </button>

                  <img
                    src={report.photo_data}
                    alt={label}
                    loading="lazy"
                    className="h-[340px] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-slate-950/10" />
                  <div
                    className="absolute inset-x-0 top-0 h-28 opacity-70"
                    style={{ background: `linear-gradient(180deg, ${meta.glow}, transparent)` }}
                  />

                  <div className="absolute inset-x-0 top-0 z-[1] flex items-start justify-between gap-3 p-4">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="grid h-10 w-10 place-items-center rounded-2xl text-white shadow-lg backdrop-blur"
                        style={{ background: meta.gradient }}
                      >
                        <Camera size={17} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">Sky watcher</p>
                        <p className="flex items-center gap-1 text-[11px] text-white/75">
                          <Clock size={11} aria-hidden="true" />
                          <time dateTime={report.created_at}>
                            {ago === 0 ? 'just now' : `${ago}m ago`}
                          </time>
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-white/20 bg-black/25 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
                      {left}m left
                    </span>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 z-[1] p-4">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white shadow-sm"
                      style={{ background: meta.soft, boxShadow: `inset 0 0 0 1px ${meta.glow}` }}
                    >
                      {label}
                    </span>
                    <p className="mt-3 text-lg font-semibold leading-tight text-white">{label}</p>
                    <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-white/75">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={12} aria-hidden="true" />
                        {Number.isFinite(report.distance_km)
                          ? `${report.distance_km} km away`
                          : 'Nearby'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-white">
                        View status
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
