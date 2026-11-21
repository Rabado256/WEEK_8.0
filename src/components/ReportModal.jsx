import { useEffect, useRef, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';
import { ApiError } from '../utils/api.js';
import { fileToPhotoData } from '../utils/photo.js';
import { submitReport } from '../services/openMeteo.js';

const CONDITIONS = [
  { value: 'CLEAR', label: 'Clear' },
  { value: 'RAIN', label: 'Rain' },
  { value: 'DUST', label: 'Dust' },
  { value: 'FLOOD', label: 'Flood' },
  { value: 'WIND', label: 'Wind' },
];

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
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/70 p-3">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Post a sky status"
        aria-describedby="status-composer-hint"
        className="relative h-[92dvh] w-full max-w-md overflow-hidden rounded-3xl bg-slate-900 shadow-2xl"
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
          className="absolute right-3 top-3 z-10 rounded-full bg-slate-950/50 p-2 text-white backdrop-blur"
        >
          <X size={18} />
        </button>

        {!photo ? (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center text-white">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-white/10">
              <Camera size={30} aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-xl font-semibold">Share a sky status</h2>
            <p id="status-composer-hint" className="mt-2 text-sm text-white/70">
              Take or choose a nature photo. It disappears in 30 minutes.
            </p>
            <button
              type="button"
              disabled={status === 'loading'}
              onClick={() => fileRef.current?.click()}
              className="mt-7 rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-900 disabled:opacity-60"
            >
              {status === 'loading' ? 'Preparing photo…' : 'Take or choose photo'}
            </button>
            {message && (
              <p role="status" className="mt-4 text-xs text-rose-300">
                {message}
              </p>
            )}
          </div>
        ) : (
          <>
            <img src={photo} alt="Your sky status preview" className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-5 pt-16">
              <div className="mb-3 h-1 overflow-hidden rounded-full bg-white/30">
                <div className="h-full w-full bg-white/90" />
              </div>
              <p className="text-xs font-medium uppercase tracking-wide text-white/75">
                Status • 30 min
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {CONDITIONS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setCondition(item.value)}
                    aria-pressed={condition === item.value}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      condition === item.value
                        ? 'border-white bg-white text-slate-900'
                        : 'border-white/40 bg-black/25 text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!condition || status === 'submitting'}
                onClick={send}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-sky-500 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Check size={16} aria-hidden="true" />
                {status === 'submitting' ? 'Posting…' : 'Post status'}
              </button>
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
