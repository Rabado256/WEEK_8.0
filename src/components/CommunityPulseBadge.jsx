import { Play, Radio } from 'lucide-react';

function relativeTime(timestamp) {
  if (!timestamp) return 'just now';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export default function CommunityPulseBadge({ consensus, reports, onOpenStatuses }) {
  const photoCount = reports?.filter((report) => report.photo_data).length ?? 0;
  if (!consensus && photoCount === 0) return null;

  return (
    <button
      type="button"
      onClick={onOpenStatuses}
      className="mt-2 inline-flex max-w-full items-center gap-2 rounded-full border border-emerald-600/20 bg-emerald-50/90 px-3 py-1.5 text-left text-[11px] text-emerald-950 shadow-sm"
    >
      <Radio size={13} className="shrink-0 text-emerald-600" aria-hidden="true" />
      <span className="truncate">
        {consensus ? (
          <>
            Verified by {consensus.report_count} local{consensus.report_count === 1 ? '' : 's'}{' '}
            nearby: {consensus.label} • {relativeTime(consensus.latest_timestamp)}
          </>
        ) : (
          `${photoCount} sky status${photoCount === 1 ? '' : 'es'} nearby`
        )}
      </span>
      {photoCount > 0 && consensus && (
        <span className="ml-1 inline-flex shrink-0 items-center gap-1 border-l border-emerald-600/20 pl-2 font-medium">
          <Play size={11} aria-hidden="true" />
          {photoCount} photo{photoCount === 1 ? '' : 's'}
        </span>
      )}
    </button>
  );
}
