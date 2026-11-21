import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const EMPTY_REPORTS = [];
const STATUS_DURATION_MS = 5000;

const CONDITION_LABELS = {
  CLEAR: 'Clear & Calm',
  RAIN: 'Raining Now',
  DUST: 'Heavy Dust / Haze',
  FLOOD: 'Waterlogged / Flooded Road',
  WIND: 'Strong Gusts',
};

function relativeTime(timestamp) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  return `${minutes}m ago`;
}

export default function StatusViewer({ open, onClose, reports, initialIndex = 0 }) {
  const sources = reports ?? EMPTY_REPORTS;
  const statuses = useMemo(
    () =>
      sources
        .filter((report) => report.photo_data)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [sources],
  );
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

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/95 p-3">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nearby sky statuses"
        className="relative h-[92dvh] w-full max-w-md overflow-hidden rounded-3xl bg-slate-900 shadow-2xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close sky statuses"
          className="absolute right-3 top-4 z-30 rounded-full bg-slate-950/50 p-2 text-white backdrop-blur"
        >
          <X size={18} />
        </button>

        {!status ? (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center text-white">
            <h2 className="text-lg font-semibold">No sky statuses nearby</h2>
            <p className="mt-2 text-sm text-white/70">Be the first to post a nature photo.</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <img
              key={status.id}
              src={status.photo_data}
              alt={`Sky status: ${CONDITION_LABELS[status.condition] ?? status.condition}`}
              className="h-full w-full object-cover"
            />

            <div className="absolute inset-x-3 top-3 z-20 flex gap-1">
              {statuses.map((item, barIndex) => (
                <div key={item.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                  <div
                    className="h-full bg-white"
                    style={{
                      width: barIndex < index ? '100%' : barIndex === index ? `${progress}%` : '0%',
                    }}
                  />
                </div>
              ))}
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

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-4 pb-6 pt-20 text-white">
              <p className="text-xs font-medium uppercase tracking-wide text-white/70">
                Sky status • 30 min
              </p>
              <p className="mt-1 text-lg font-semibold">
                {CONDITION_LABELS[status.condition] ?? status.condition}
              </p>
              <p className="mt-0.5 text-xs text-white/75">
                {relativeTime(status.created_at)} · {status.distance_km ?? '?'} km away
              </p>
            </div>

            <div className="pointer-events-none absolute bottom-6 right-4 z-20 text-white/60">
              <ChevronLeft size={16} className="inline" aria-hidden="true" />
              <ChevronRight size={16} className="inline" aria-hidden="true" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
