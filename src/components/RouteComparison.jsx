import { haversineKm } from '../../shared/geoMath.js';

function SummaryColumn({ title, summary }) {
  return (
    <div className="min-w-0 flex-1 rounded-xl bg-white/70 p-3">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {title}
      </p>
      {summary ? (
        <>
          <p className="mt-1 text-sm font-semibold text-slate-900">{summary.condition}</p>
          <p className="mt-1 text-xs text-slate-600">
            {summary.temperature ?? '—'}°C · wind {summary.windSpeed ?? '—'} km/h
          </p>
          <p className="text-xs text-slate-600">
            Rain {summary.precipitation ?? 0} mm · UV {summary.uvIndex ?? '—'}
          </p>
        </>
      ) : (
        <p className="mt-2 text-xs text-slate-500">No data</p>
      )}
    </div>
  );
}

export default function RouteComparison({
  origin,
  destination,
  originSummary,
  destSummary,
  actionWindow,
}) {
  if (!destination) {
    return <p className="text-xs text-slate-600">Set a destination to compare conditions.</p>;
  }

  const distanceKm = haversineKm(origin.lat, origin.lon, destination.lat, destination.lon);
  if (distanceKm < 0.5) {
    return <p className="text-sm font-medium text-slate-800">You&apos;re already in this zone</p>;
  }

  return (
    <div>
      <div className="flex gap-2">
        <SummaryColumn title="Origin" summary={originSummary} />
        <SummaryColumn title="Destination" summary={destSummary} />
      </div>
      {actionWindow && (
        <p className="mt-2 text-xs font-medium text-slate-700">
          {actionWindow.hours
            ? `Best window: ${actionWindow.label}`
            : `Timing: ${actionWindow.label}`}
        </p>
      )}
    </div>
  );
}
