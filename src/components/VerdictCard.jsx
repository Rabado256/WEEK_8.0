import { ChevronDown, ChevronUp, CloudRain, CloudSun, RotateCw, Sun, Wind } from 'lucide-react';
import AirQualityBanner from './AirQualityBanner.jsx';
import CommunityPulseBadge from './CommunityPulseBadge.jsx';
import RouteComparison from './RouteComparison.jsx';

const ICONS = {
  clear: CloudSun,
  rain: CloudRain,
  heat: Sun,
  dust: Wind,
};

export default function VerdictCard({
  payload,
  isLoading,
  errorType,
  isOffline,
  offlineLabel,
  origin,
  destination,
  isExpanded,
  onToggleExpanded,
  onOpenStatuses,
  onRefresh,
}) {
  const mood = payload?.moodTheme ?? 'clear';
  const Icon = ICONS[mood] ?? CloudSun;

  return (
    <section
      aria-label="Movement verdict"
      className="pointer-events-auto mx-auto w-full max-w-2xl rounded-3xl border border-white/70 bg-white/92 p-4 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--accent)]/10 text-[var(--accent)]">
          <Icon size={22} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p
            aria-live="polite"
            aria-atomic="true"
            className="text-sm font-semibold leading-snug text-slate-900 sm:text-base"
          >
            {isLoading
              ? 'Reading the sky…'
              : (payload?.verdictText ??
                (errorType === 'weather'
                  ? 'Weather data is currently unavailable.'
                  : 'No verdict yet.'))}
          </p>
          {isOffline && offlineLabel && (
            <p className="mt-0.5 text-[11px] text-slate-500">{offlineLabel}</p>
          )}
          {payload?.actionWindow && !isLoading && (
            <p className="mt-0.5 text-[11px] font-medium text-[var(--accent-ink)]">
              {payload.actionWindow.label}
            </p>
          )}
        </div>
      </div>

      {!isLoading && <AirQualityBanner dustAlert={payload?.dustAlert} />}
      {!isLoading && (
        <CommunityPulseBadge
          consensus={payload?.communityConsensus}
          reports={payload?.nearbyReports}
          onOpenStatuses={onOpenStatuses}
        />
      )}

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={isExpanded}
          className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
        >
          {isExpanded ? 'Less' : 'Details'}
          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="Refresh weather now"
          title="Refresh weather now"
          className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCw size={14} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {isExpanded && (
        <div className="mt-3 border-t border-slate-200/70 pt-3">
          <RouteComparison
            origin={origin}
            destination={destination}
            originSummary={payload?.originSummary}
            destSummary={payload?.destSummary}
            actionWindow={payload?.actionWindow}
          />
        </div>
      )}
    </section>
  );
}
