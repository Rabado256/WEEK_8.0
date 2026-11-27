import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, Sparkles, X } from 'lucide-react';
import { ApiError } from '../utils/api.js';
import { fileToPhotoData } from '../utils/photo.js';
import { conditionMeta } from '../utils/statuses.js';
import { submitReport } from '../services/openMeteo.js';

const CONDITIONS = ['CLEAR', 'RAIN', 'DUST', 'FLOOD', 'WIND'];

export default function ReportModal({ open, onClose, origin, onSubmitted }) {
  const [photo, setPhoto] = useState(null);
  const [condition, setCondition] = useState(null);
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const closeRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setPhoto(null);
    setCondition(null);
    setStatus('idle');
    setMessage('');
    closeRef.current?.focus();
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatus('loading');
    setMessage('');
    try {
      setPhoto(await fileToPhotoData(file));
      setStatus('idle');
    } catch {
      setStatus('error');
      setMessage('Could not read that photo. Try another one.');
    }
    event.target.value = '';
  }

  async function send() {
    if (!origin || origin.isFallback || !photo || !condition) return;
    setStatus('submitting');
    setMessage('');
    try {
      await submitReport(condition, origin.lat, origin.lon, photo);
      setStatus('success');
      setMessage('Your sky status is live for 30 minutes.');
      onSubmitted?.();
      setTimeout(onClose, 1300);
    } catch (error) {
      setStatus('error');
      setMessage(
        error instanceof ApiError ? error.message : 'Could not post your status. Try again.',
      );
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-md sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Post a sky status"
        aria-describedby="status-composer-hint"
        className="relative h-[min(92dvh,760px)] w-full max-w-[460px] overflow-hidden rounded-[36px] bg-slate-900 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFile}
        />

        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close status composer"
          className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-black/30 text-white backdrop-blur-md transition hover:bg-black/45"
        >
          <X size={18} />
        </button>

        {!photo ? (
          <div className="relative flex h-full flex-col overflow-hidden px-7 pb-7 pt-8 text-white">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.28),transparent_35%),radial-gradient(circle_at_80%_20%,rgba(251,191,36,0.18),transparent_28%),linear-gradient(180deg,#0f172a_0%,#020617_100%)]" />
            <div className="absolute -left-20 top-24 h-48 w-48 rounded-full bg-sky-400/15 blur-3xl" />
            <div className="absolute -right-12 bottom-20 h-56 w-56 rounded-full bg-amber-300/10 blur-3xl" />

            <div className="relative">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/75 ring-1 ring-white/10">
                <Sparkles size={11} aria-hidden="true" />
                30-minute status
              </p>
              <h2 className="mt-5 text-3xl font-semibold tracking-tight">Share a sky status</h2>
              <p
                id="status-composer-hint"
                className="mt-3 max-w-xs text-sm leading-relaxed text-white/68"
              >
                Capture the real sky around you. Your photo helps nearby people decide before they
                step out.
              </p>
            </div>

            <div className="relative mt-8 flex flex-1 items-center justify-center">
              <div className="relative grid h-52 w-52 place-items-center rounded-[40px] bg-white/[0.07] ring-1 ring-white/10 backdrop-blur">
                <div className="absolute inset-4 rounded-[32px] border border-dashed border-white/20" />
                <div className="grid h-20 w-20 place-items-center rounded-[28px] bg-white text-slate-900 shadow-2xl shadow-sky-950/40">
                  <Camera size={34} aria-hidden="true" />
                </div>
              </div>
            </div>

            <div className="relative space-y-3">
              <button
                type="button"
                disabled={status === 'loading'}
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60"
              >
                <ImagePlus size={17} aria-hidden="true" />
                {status === 'loading' ? 'Preparing photo…' : 'Take or choose photo'}
              </button>
              <p className="text-center text-[11px] text-white/45">
                Visible nearby for 30 minutes · one post every 15 minutes
              </p>
              {message && (
                <p role="status" className="text-center text-xs text-rose-300">
                  {message}
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            <img
              src={photo}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
            />
            <img
              src={photo}
              alt="Your sky status preview"
              className="relative h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/55 via-black/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-5 pb-5 pt-24">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/65">
                Preview status
              </p>
              <p className="mt-2 text-sm text-white/80">
                Pick the condition that best matches this photo.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {CONDITIONS.map((value) => {
                  const meta = conditionMeta(value);
                  const active = condition === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setCondition(value)}
                      aria-pressed={active}
                      className="rounded-full px-3.5 py-2 text-xs font-semibold transition"
                      style={{
                        color: active ? '#0f172a' : 'white',
                        background: active ? 'white' : meta.soft,
                        boxShadow: active
                          ? '0 8px 24px rgba(255,255,255,0.2)'
                          : `inset 0 0 0 1px ${meta.glow}`,
                      }}
                    >
                      {meta.short}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  disabled={!condition || status === 'submitting'}
                  onClick={send}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-slate-900 disabled:opacity-45"
                >
                  <Check size={16} aria-hidden="true" />
                  {status === 'submitting' ? 'Posting…' : 'Post status'}
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="grid place-items-center rounded-2xl bg-white/12 px-4 text-white ring-1 ring-white/15 backdrop-blur"
                  aria-label="Change photo"
                  title="Change photo"
                >
                  <Camera size={18} aria-hidden="true" />
                </button>
              </div>

              {message && (
                <p
                  role="status"
                  className={`mt-3 text-center text-xs ${status === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}
                >
                  {message}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
