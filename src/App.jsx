import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudSun, RefreshCw } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import WeatherScene from './components/WeatherScene.jsx';
import ReportModal from './components/ReportModal.jsx';
import SearchOverlay from './components/SearchOverlay.jsx';
import StatusFeed from './components/StatusFeed.jsx';
import StatusViewer from './components/StatusViewer.jsx';
import VerdictCard from './components/VerdictCard.jsx';
import { leaveLocation } from './services/openMeteo.js';
import { useGeolocation } from './hooks/useGeolocation.js';
import { useWeatherDecision } from './hooks/useWeatherDecision.js';

export default function App() {
  const decisionRef = useRef(null);
  const handleLeaveArea = useCallback(async ({ lat, lon }) => {
    decisionRef.current?.clearReports();
    try {
      await leaveLocation(lat, lon);
    } catch {
      return;
    }
  }, []);

  const { origin, isLocating, setManualOrigin } = useGeolocation({
    onLeaveArea: handleLeaveArea,
  });
  const [destination, setDestination] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isStatusViewerOpen, setIsStatusViewerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('weather');
  const [statusViewerIndex, setStatusViewerIndex] = useState(0);
  const searchInputRef = useRef(null);
  const decision = useWeatherDecision(origin, destination);
  decisionRef.current = decision;

  useEffect(() => {
    if (origin?.isFallback) searchInputRef.current?.focus();
  }, [origin]);

  const mood = decision.decisionPayload?.moodTheme ?? 'clear';
  const safeDestination = origin ? destination : null;
  const nearbyReports = decision.decisionPayload?.nearbyReports;
  const statusCount = nearbyReports?.filter((report) => report.photo_data).length ?? 0;

  return (
    <ErrorBoundary>
      <div
        data-mood={mood}
        className="relative h-dvh w-screen overflow-hidden bg-[var(--surface)] text-[var(--ink)]"
      >
        <WeatherScene
          payload={decision.decisionPayload}
          isLoading={decision.isLoading || !origin}
        />

        {activeTab === 'weather' ? (
          <>
            <SearchOverlay
              origin={origin}
              destination={safeDestination}
              inputRef={searchInputRef}
              onSelectDestination={setDestination}
              onSetOrigin={setManualOrigin}
            />

            {!origin && isLocating && (
              <p className="pointer-events-none absolute left-1/2 top-24 z-[400] -translate-x-1/2 rounded-full bg-white/85 px-4 py-1.5 text-xs text-slate-600 shadow">
                Finding your location…
              </p>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-16 z-[400] p-3 sm:p-5">
              <VerdictCard
                payload={decision.decisionPayload}
                isLoading={decision.isLoading || !origin}
                errorType={decision.errorType}
                isOffline={decision.isOffline}
                offlineLabel={decision.offlineLabel}
                origin={origin}
                destination={safeDestination}
                isExpanded={isExpanded}
                onToggleExpanded={() => setIsExpanded((value) => !value)}
                onOpenStatuses={() => setActiveTab('statuses')}
                onRefresh={decision.refresh}
              />
            </div>
          </>
        ) : (
          <StatusFeed
            reports={nearbyReports}
            canPost={Boolean(origin && !origin.isFallback)}
            onCompose={() => setIsReportModalOpen(true)}
            onOpenStatus={(index) => {
              setStatusViewerIndex(index);
              setIsStatusViewerOpen(true);
            }}
          />
        )}

        <nav className="absolute inset-x-0 bottom-0 z-[950] border-t border-white/60 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-md">
            <button
              type="button"
              onClick={() => setActiveTab('weather')}
              aria-current={activeTab === 'weather' ? 'page' : undefined}
              className={`flex flex-1 items-center justify-center gap-2 py-3 text-xs font-medium ${
                activeTab === 'weather' ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              <CloudSun size={16} aria-hidden="true" />
              Weather
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('statuses')}
              aria-current={activeTab === 'statuses' ? 'page' : undefined}
              className={`flex flex-1 items-center justify-center gap-2 py-3 text-xs font-medium ${
                activeTab === 'statuses' ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Statuses
              {statusCount > 0 && (
                <span className="rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] text-white">
                  {statusCount}
                </span>
              )}
            </button>
          </div>
        </nav>

        <ReportModal
          open={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          origin={origin}
          onSubmitted={decision.refresh}
        />

        <StatusViewer
          open={isStatusViewerOpen}
          onClose={() => setIsStatusViewerOpen(false)}
          reports={nearbyReports}
          initialIndex={statusViewerIndex}
        />
      </div>
    </ErrorBoundary>
  );
}
