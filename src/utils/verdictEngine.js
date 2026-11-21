const RAIN_PROBABILITY_THRESHOLD = 60;
const RAIN_AMOUNT_THRESHOLD = 0.5;
const HEAVY_RAIN_THRESHOLD = 1.0;
const CLEAR_PROBABILITY_THRESHOLD = 20;
const HEAT_THRESHOLD = 36;
const UV_THRESHOLD = 8;
const DUST_MODERATE_THRESHOLD = 75;
const DUST_HEAVY_THRESHOLD = 150;
const DUST_PARTICLES_THRESHOLD = 100;
const PM25_DORMANT_THRESHOLD = 35;
const LAUNDRY_PROBABILITY_THRESHOLD = 15;
const LAUNDRY_PM10_THRESHOLD = 100;
const LAUNDRY_WIND_THRESHOLD = 8;

const WEATHER_LABELS = [
  [0, 'Clear sky'],
  [1, 'Mainly clear'],
  [2, 'Partly cloudy'],
  [3, 'Overcast'],
  [45, 'Foggy'],
  [48, 'Rime fog'],
  [51, 'Light drizzle'],
  [53, 'Drizzle'],
  [55, 'Heavy drizzle'],
  [61, 'Light rain'],
  [63, 'Rain'],
  [65, 'Heavy rain'],
  [71, 'Light snow'],
  [73, 'Snow'],
  [75, 'Heavy snow'],
  [77, 'Snow grains'],
  [80, 'Light showers'],
  [81, 'Showers'],
  [82, 'Heavy showers'],
  [85, 'Snow showers'],
  [86, 'Heavy snow showers'],
  [95, 'Thunderstorm'],
  [96, 'Thunderstorm with hail'],
  [99, 'Severe thunderstorm'],
];

function round(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

function formatTime(time) {
  return typeof time === 'string' ? time.slice(11, 16) : null;
}

function weatherLabel(code) {
  if (code === null || code === undefined) return 'Unknown conditions';
  const match = WEATHER_LABELS.find(([value]) => value === code);
  return match ? match[1] : 'Changing conditions';
}

function resolveScene(current, uvIndex, dustAlert, verdictKind) {
  const code = current.weather_code;
  const feelsLike = current.apparent_temperature ?? current.temperature_2m;
  const windSpeed = current.wind_speed_10m ?? 0;
  const snowCodes = [71, 73, 75, 77, 85, 86];
  const stormCodes = [95, 96, 99];
  const rainCodes = [51, 53, 55, 61, 63, 65, 80, 81, 82];
  const fogCodes = [45, 48];

  if (stormCodes.includes(code)) return { kind: 'storm', label: 'Thunderstorm', mood: 'storm' };
  if (snowCodes.includes(code) || (Number.isFinite(feelsLike) && feelsLike <= 0)) {
    return { kind: 'winter', label: 'Winter', mood: 'winter' };
  }
  if (Number.isFinite(feelsLike) && feelsLike < 10) {
    return { kind: 'cold', label: 'Cold', mood: 'cold' };
  }
  if (dustAlert) return { kind: 'dust', label: 'Dusty', mood: 'dust' };
  if (
    verdictKind === 'heat' ||
    (Number.isFinite(feelsLike) && feelsLike >= HEAT_THRESHOLD) ||
    uvIndex >= UV_THRESHOLD
  ) {
    return { kind: 'heat', label: 'Hot', mood: 'heat' };
  }
  if (rainCodes.includes(code) || verdictKind === 'rain') {
    return { kind: 'rain', label: 'Rainy', mood: 'rain' };
  }
  if (fogCodes.includes(code)) return { kind: 'fog', label: 'Foggy', mood: 'fog' };
  if (windSpeed > 25) return { kind: 'wind', label: 'Windy', mood: 'wind' };
  if (code === 0) return { kind: 'sun', label: 'Sunny', mood: 'clear' };
  if (code >= 1 && code <= 3) return { kind: 'cloudy', label: 'Cloudy', mood: 'cloudy' };
  return { kind: 'sun', label: 'Sunny', mood: 'clear' };
}

function startIndex(forecast) {
  const currentHour = forecast?.current?.time?.slice(0, 13);
  const times = forecast?.hourly?.time ?? [];
  if (!currentHour) return 0;
  const index = times.findIndex((time) => time.slice(0, 13) >= currentHour);
  return index === -1 ? 0 : index;
}

function hourlySlice(forecast, count) {
  const hourly = forecast?.hourly ?? {};
  const first = startIndex(forecast);
  return Array.from({ length: count }, (_, offset) => {
    const index = first + offset;
    return {
      time: hourly.time?.[index],
      precipitationProbability: hourly.precipitation_probability?.[index] ?? 0,
      precipitation: hourly.precipitation?.[index] ?? 0,
      temperature: hourly.temperature_2m?.[index] ?? 0,
      uvIndex: hourly.uv_index?.[index] ?? 0,
    };
  }).filter((hour) => hour.time);
}

function timeStamp(forecast, time) {
  if (!time) return null;
  const offset = Number(forecast?.utc_offset_seconds ?? 0);
  const epoch = Date.parse(`${time}Z`) - offset * 1000;
  return { time, epoch: Number.isFinite(epoch) ? epoch : 0, forecast };
}

function displayTime(entry, showZone) {
  if (!entry) return null;
  const time = formatTime(entry.time);
  if (!showZone) return time;
  const zone = entry.forecast?.timezone_abbreviation;
  return zone ? `${time} ${zone}` : time;
}

function earliestTime(entries) {
  const valid = entries.filter(Boolean);
  if (valid.length === 0) return null;
  return valid.reduce((best, entry) => (entry.epoch < best.epoch ? entry : best));
}

function latestTime(entries) {
  const valid = entries.filter(Boolean);
  if (valid.length === 0) return null;
  return valid.reduce((best, entry) => (entry.epoch > best.epoch ? entry : best));
}

function summarize(forecast, uvIndex = null) {
  const current = forecast?.current ?? {};
  return {
    condition: weatherLabel(current.weather_code),
    temperature: round(current.temperature_2m),
    apparentTemperature: round(current.apparent_temperature),
    precipitation: round(current.precipitation, 2),
    windSpeed: round(current.wind_speed_10m),
    weatherCode: current.weather_code ?? null,
    uvIndex: round(uvIndex),
  };
}

function buildDustAlert(pm10, pm25, dust) {
  const clean = pm10 < DUST_MODERATE_THRESHOLD && pm25 < PM25_DORMANT_THRESHOLD;
  if (clean) return null;

  const isHeavy = pm10 >= DUST_HEAVY_THRESHOLD || dust >= DUST_PARTICLES_THRESHOLD;
  return {
    level: isHeavy ? 'heavy' : 'moderate',
    text: isHeavy
      ? 'Heavy dust plume active. Wear a mask outdoors and expect reduced road visibility.'
      : 'Dusty haze detected. Sensitive groups should limit prolonged outdoor exertion.',
    metric: `PM10 ${Math.round(pm10)} µg/m³ · PM2.5 ${Math.round(pm25)} µg/m³`,
  };
}

function findRainWindow(forecast, hours = 2) {
  const hour = hourlySlice(forecast, hours + 1)
    .slice(1)
    .find(
      (entry) =>
        entry.precipitationProbability >= RAIN_PROBABILITY_THRESHOLD ||
        entry.precipitation > RAIN_AMOUNT_THRESHOLD,
    );
  return hour?.time ?? null;
}

function findClearWindow(forecast) {
  const hour = hourlySlice(forecast, 3)
    .slice(1)
    .find(
      (entry) =>
        entry.precipitationProbability < CLEAR_PROBABILITY_THRESHOLD &&
        entry.precipitation <= RAIN_AMOUNT_THRESHOLD,
    );
  return hour?.time ?? null;
}

function findHeatEnd(forecast, uvIndex) {
  const currentTemperature = forecast?.current?.apparent_temperature ?? 0;
  if (currentTemperature < HEAT_THRESHOLD && (uvIndex ?? 0) < UV_THRESHOLD) return null;

  const hours = hourlySlice(forecast, 6);
  const coolerHour = hours.find(
    (entry) => entry.temperature < HEAT_THRESHOLD && entry.uvIndex < UV_THRESHOLD,
  );
  return coolerHour?.time ?? hours.at(-1)?.time ?? null;
}

function findLaundryHours(forecast, pm10, windSpeed) {
  if (pm10 >= LAUNDRY_PM10_THRESHOLD || windSpeed <= LAUNDRY_WIND_THRESHOLD) return 0;

  let hours = 0;
  for (const entry of hourlySlice(forecast, 4)) {
    if (entry.precipitationProbability >= LAUNDRY_PROBABILITY_THRESHOLD) break;
    hours += 1;
  }
  return hours;
}

export function evaluateVerdict(originData, destData, aqData, communityReports) {
  const aqCurrent = aqData?.current ?? {};
  const pm10 = aqCurrent.pm10 ?? 0;
  const pm25 = aqCurrent.pm2_5 ?? 0;
  const dust = aqCurrent.dust ?? 0;
  const uvIndex = aqCurrent.uv_index ?? 0;
  const current = originData?.current ?? {};
  const windSpeed = current.wind_speed_10m ?? 0;

  const originZone = originData?.timezone;
  const destZone = destData?.timezone;
  const showZone = Boolean(destData && originZone && destZone && originZone !== destZone);

  const dustAlert = buildDustAlert(pm10, pm25, dust);
  const rainTime = displayTime(
    earliestTime([
      timeStamp(originData, findRainWindow(originData)),
      destData ? timeStamp(destData, findRainWindow(destData)) : null,
    ]),
    showZone,
  );
  const isRaining = (current.precipitation ?? 0) > HEAVY_RAIN_THRESHOLD;
  const clearTime = displayTime(
    isRaining ? timeStamp(originData, findClearWindow(originData)) : null,
    showZone,
  );
  const heatEnd = displayTime(
    latestTime([
      timeStamp(originData, findHeatEnd(originData, uvIndex)),
      destData ? timeStamp(destData, findHeatEnd(destData, uvIndex)) : null,
    ]),
    showZone,
  );
  const laundryHours = destData ? 0 : findLaundryHours(originData, pm10, windSpeed);

  let kind = 'clear';
  let verdictText;
  let actionWindow = null;

  if (rainTime) {
    kind = 'rain';
    verdictText = `Rain expected along your route by ${rainTime}. Leave before ${rainTime} or carry rain gear.`;
    actionWindow = { type: 'leave-before', time: rainTime, label: `Leave before ${rainTime}` };
  } else if (isRaining && clearTime) {
    kind = 'rain';
    verdictText = `Currently raining. Wait until ${clearTime} for a clear travel window.`;
    actionWindow = { type: 'wait-until', time: clearTime, label: `Wait until ${clearTime}` };
  } else if (isRaining) {
    kind = 'rain';
    verdictText = 'Currently raining. Carry rain gear and allow extra travel time.';
  } else if (heatEnd) {
    kind = 'heat';
    verdictText = `Extreme heat & UV peak until ${heatEnd}. Stick to shaded routes and carry water.`;
    actionWindow = { type: 'until', time: heatEnd, label: `Until ${heatEnd}` };
  } else if (laundryHours > 0) {
    verdictText = `Clear, breezy window for the next ${laundryHours} hours — ideal for outdoor chores or drying laundry.`;
    actionWindow = { type: 'window', hours: laundryHours, label: `${laundryHours}h clear window` };
  } else {
    verdictText = destData
      ? 'No rain, extreme heat or heavy dust on your route — good to go.'
      : "Conditions look clear — head out when you're ready.";
  }

  const scene = resolveScene(current, uvIndex, dustAlert, kind);

  return {
    verdictText,
    actionWindow,
    moodTheme: scene.mood,
    scene,
    originSummary: summarize(originData, uvIndex),
    destSummary: destData ? summarize(destData, uvIndex) : null,
    dustAlert,
    communityConsensus: communityReports?.consensus ?? null,
    nearbyReports: communityReports?.reports ?? [],
  };
}
