import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';

const SCENE_ICONS = {
  sun: Sun,
  cloudy: CloudSun,
  rain: CloudRain,
  storm: CloudLightning,
  winter: Snowflake,
  cold: Thermometer,
  heat: Sun,
  dust: Wind,
  fog: CloudFog,
  wind: Wind,
};

export default function WeatherScene({ payload, isLoading }) {
  const scene = payload?.scene;
  const kind = scene?.kind ?? 'sun';
  const summary = payload?.originSummary;
  const temperature = summary?.apparentTemperature ?? summary?.temperature;
  const Icon = SCENE_ICONS[kind] ?? Cloud;
  const label = isLoading && !payload ? 'Reading the sky…' : (scene?.label ?? 'Sunny');

  return (
    <div className={`weather-scene weather-scene--${kind} absolute inset-0 z-0 overflow-hidden`}>
      <div className="weather-scene__glow" aria-hidden="true" />
      <div className="weather-scene__particles" aria-hidden="true" />

      <div className="pointer-events-none absolute inset-x-0 top-[16%] flex flex-col items-center px-6 text-center">
        <div className="weather-scene__icon">
          <Icon size={132} strokeWidth={1.15} />
        </div>
        <p className="mt-5 text-2xl font-semibold tracking-tight text-[var(--ink)]">{label}</p>
        {temperature !== null && temperature !== undefined && (
          <p className="mt-1 text-5xl font-light tracking-tighter text-[var(--ink)]">
            {Math.round(temperature)}°
          </p>
        )}
        {summary?.condition && (
          <p className="mt-2 text-xs font-medium text-slate-500">{summary.condition}</p>
        )}
      </div>
    </div>
  );
}
