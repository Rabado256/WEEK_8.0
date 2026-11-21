export default function AirQualityBanner({ dustAlert }) {
  if (!dustAlert) return null;

  const isHeavy = dustAlert.level === 'heavy';
  return (
    <div
      role="status"
      className={`mt-2 rounded-xl border px-3 py-2 ${
        isHeavy ? 'border-amber-700/30 bg-amber-100/80' : 'border-amber-500/30 bg-amber-50/80'
      }`}
    >
      <p className="text-xs font-semibold text-amber-950 sm:text-sm">{dustAlert.text}</p>
      <p className="mt-0.5 text-[11px] text-amber-900/80">{dustAlert.metric}</p>
    </div>
  );
}
