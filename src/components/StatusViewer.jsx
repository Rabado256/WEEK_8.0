import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin, X } from 'lucide-react';
import { conditionMeta, minutesAgo, minutesLeft, visibleStatuses } from '../utils/statuses.js';

const EMPTY_REPORTS = [];
const STATUS_DURATION_MS = 5000;

export default function StatusViewer({ open, onClose, reports, initialIndex = 0 }) {
  const sources = reports ?? EMPTY_REPORTS;
  const statuses = useMemo(() => visibleStatuses(sources), [sources]);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setIndex(Math.min(initialIndex, Math.max(statuses.length - 1, 0)));
    setProgress(0);
    closeRef.current?.focus();
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight')
        setIndex((value) => (value + 1) % Math.max(statuses.length, 1));
      if (event.key === 'ArrowLeft')
        setIndex(
          (value) => (value - 1 + Math.max(statuses.length, 1)) % Math.max(statuses.length, 1),
        );
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, statuses.length, initialIndex]);

  useEffect(() => {
    if (!open || statuses.length === 0) return undefined;
    setProgress(0);
    const started = Date.now();
    const timer = setInterval(() => {
      const next = ((Date.now() - started) / STATUS_DURATION_MS) * 100;
      if (next >= 100) {
        setIndex((value) => (value + 1) % statuses.length);
      } else {
        setProgress(next);
      }
    }, 60);
    return () => clearInterval(timer);
  }, [open, index, statuses.length]);

  if (!open) return null;

  const status = statuses[index];
  const ago = status ? minutesAgo(status.created_at) : 0;
  const left = status ? minutesLeft(status) : 0;
  const meta = status ? conditionMeta(status.condition) : null;

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nearby sky statuses"
        className="relative h-[min(92dvh,760px)] w-full max-w-[460px] overflow-hidden rounded-[36px] bg-slate-900 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.85)] ring-1 ring-white/10"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close sky statuses"
          className="absolute right-4 top-5 z-30 grid h-10 w-10 place-items-center rounded-full bg-black/30 text-white backdrop-blur-md transition hover:bg-black/45"
        >
          <X size={18} />
        </button>

        {!status ? (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center text-white">
            <div className="grid h-16 w-16 place-items-center rounded-[24px] bg-white/10 text-white/80">
              <Clock size={28} aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-xl font-semibold">No sky statuses nearby</h2>
            <p className="mt-2 max-w-xs text-sm text-white/65">
              Be the first to post a real sky moment for this area.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-7 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-slate-900"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="absolute inset-0">
              <img
                src={status.photo_data}
                alt=""
                aria-hidden="true"
                className="h-full w-full scale-110 object-cover opacity-35 blur-2xl"
              />
              <div className="absolute inset-0 bg-slate-950/35" />
            </div>

            <img
              key={status.id}
              src={status.photo_data}
              alt={`Sky status: ${meta.label}`}
              className="relative h-full w-full object-cover"
            />

            <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/55 via-black/10 to-transparent px-4 pb-16 pt-4">
              <div className="mr-12 flex gap-1.5">
                {statuses.map((item, barIndex) => (
                  <div
                    key={item.id}
                    className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                  >
                    <div
                      className="h-full rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.8)]"
                      style={{
                        width:
                          barIndex < index ? '100%' : barIndex === index ? `${progress}%` : '0%',
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-3">
                <div
                  className="grid h-10 w-10 place-items-center rounded-2xl text-sm font-bold text-white shadow-lg"
                  style={{ background: meta.gradient }}
                >
                  {meta.short.slice(0, 1)}
                </div>
                <div className="min-w-0 text-white">
                  <p className="truncate text-sm font-semibold">Sky watcher</p>
                  <p className="text-[11px] text-white/75">
                    {ago === 0 ? 'just now' : `${ago}m ago`} · {left}m left
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              aria-label="Previous status"
              onClick={() => setIndex((value) => (value - 1 + statuses.length) % statuses.length)}
              className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-default"
            />
            <button
              type="button"
              aria-label="Next status"
              onClick={() => setIndex((value) => (value + 1) % statuses.length)}
              className="absolute inset-y-0 right-0 z-10 w-1/3 cursor-default"
            />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-5 pb-6 pt-28 text-white">
              <span
                className="inline-flex rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white"
                style={{ background: meta.soft, boxShadow: `inset 0 0 0 1px ${meta.glow}` }}
              >
                {meta.label}
              </span>
              <p className="mt-3 text-2xl font-semibold tracking-tight">{meta.label}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={13} aria-hidden="true" />
                  {ago === 0 ? 'Just posted' : `${ago} minutes ago`}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} aria-hidden="true" />
                  {Number.isFinite(status.distance_km) ? `${status.distance_km} km away` : 'Nearby'}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between text-[11px] text-white/55">
                <span>Tap sides or use arrow keys</span>
                <span className="inline-flex items-center gap-1">
                  <ChevronLeft size={14} aria-hidden="true" />
                  <ChevronRight size={14} aria-hidden="true" />
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
