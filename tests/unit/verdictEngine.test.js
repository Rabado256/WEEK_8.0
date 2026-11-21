import { describe, expect, it } from 'vitest';
import { evaluateVerdict } from '../../src/utils/verdictEngine.js';

function makeForecast({
  code = 0,
  temp = 28,
  apparent = 28,
  precipitation = 0,
  wind = 5,
  hours = [],
} = {}) {
  const times = hours.map((_, index) => `2026-06-01T${String(10 + index).padStart(2, '0')}:00`);
  return {
    current: {
      time: '2026-06-01T10:00',
      weather_code: code,
      temperature_2m: temp,
      apparent_temperature: apparent,
      precipitation,
      wind_speed_10m: wind,
    },
    hourly: {
      time: times,
      precipitation_probability: hours.map((hour) => hour.pp ?? 0),
      precipitation: hours.map((hour) => hour.precip ?? 0),
      temperature_2m: hours.map((hour) => hour.temp ?? temp),
      uv_index: hours.map((hour) => hour.uv ?? 3),
    },
  };
}

function makeAir({ pm10 = 10, pm25 = 5, dust = 0, uv = 3 } = {}) {
  return { current: { pm10, pm2_5: pm25, dust, uv_index: uv } };
}

const emptyReports = { meta: { active_count: 0 }, consensus: null, reports: [] };
const plainHours = [{}, {}, {}, {}];

describe('evaluateVerdict', () => {
  it('returns the clear default for benign conditions', () => {
    const result = evaluateVerdict(
      makeForecast({ hours: plainHours }),
      null,
      makeAir(),
      emptyReports,
    );
    expect(result.verdictText).toContain('head out when you');
    expect(result.actionWindow).toBeNull();
    expect(result.moodTheme).toBe('clear');
    expect(result.dustAlert).toBeNull();
  });

  it('surfaces a laundry window when windy, dry and clean', () => {
    const result = evaluateVerdict(
      makeForecast({ wind: 12, hours: plainHours }),
      null,
      makeAir({ pm10: 20 }),
      emptyReports,
    );
    expect(result.verdictText).toContain('ideal for outdoor chores');
    expect(result.actionWindow).toEqual({
      type: 'window',
      hours: 4,
      label: '4h clear window',
    });
  });

  it('stops the laundry window at incoming rain probability', () => {
    const result = evaluateVerdict(
      makeForecast({ wind: 12, hours: [{}, {}, {}, { pp: 20 }] }),
      null,
      makeAir({ pm10: 20 }),
      emptyReports,
    );
    expect(result.actionWindow?.hours).toBe(3);
  });

  it('warns about origin rain and gives a leave-before window', () => {
    const result = evaluateVerdict(
      makeForecast({ hours: [{}, { pp: 80 }, {}] }),
      null,
      makeAir(),
      emptyReports,
    );
    expect(result.verdictText).toContain('Rain expected along your route by 11:00');
    expect(result.actionWindow).toEqual({
      type: 'leave-before',
      time: '11:00',
      label: 'Leave before 11:00',
    });
    expect(result.moodTheme).toBe('rain');
  });

  it('tells a currently-raining user to wait for a clear hour', () => {
    const result = evaluateVerdict(
      makeForecast({ precipitation: 1.5, hours: [{ pp: 10 }, { pp: 10 }, {}] }),
      null,
      makeAir(),
      emptyReports,
    );
    expect(result.verdictText).toContain('Wait until 11:00');
    expect(result.actionWindow?.type).toBe('wait-until');
  });

  it('uses the latest heat end when heat or UV is extreme', () => {
    const result = evaluateVerdict(
      makeForecast({
        apparent: 38,
        hours: Array.from({ length: 6 }, () => ({ temp: 34, uv: 9 })),
      }),
      null,
      makeAir({ uv: 9 }),
      emptyReports,
    );
    expect(result.verdictText).toContain('Extreme heat & UV peak until 15:00');
    expect(result.moodTheme).toBe('heat');
  });

  it('adds a moderate dust alert without overriding the clear verdict', () => {
    const result = evaluateVerdict(
      makeForecast({ hours: plainHours }),
      null,
      makeAir({ pm10: 90, pm25: 20 }),
      emptyReports,
    );
    expect(result.dustAlert?.level).toBe('moderate');
    expect(result.dustAlert?.text).toContain('Dusty haze detected');
    expect(result.moodTheme).toBe('dust');
    expect(result.verdictText).toContain('head out when you');
  });

  it('adds a heavy dust alert and masks the accent mood', () => {
    const result = evaluateVerdict(
      makeForecast({ hours: plainHours }),
      null,
      makeAir({ pm10: 160, dust: 60 }),
      emptyReports,
    );
    expect(result.dustAlert?.level).toBe('heavy');
    expect(result.dustAlert?.text).toContain('Heavy dust plume active');
    expect(result.moodTheme).toBe('dust');
  });

  it('detects rain that only exists at the destination', () => {
    const origin = makeForecast({ hours: plainHours });
    const destination = makeForecast({ hours: [{}, { pp: 90 }, {}] });
    const result = evaluateVerdict(origin, destination, makeAir(), emptyReports);
    expect(result.verdictText).toContain('Rain expected along your route by 11:00');
    expect(result.destSummary).not.toBeNull();
    expect(result.actionWindow?.hours).toBeUndefined();
  });

  it('compares route times by absolute time across timezones', () => {
    const origin = {
      ...makeForecast({ hours: [{}, { pp: 90 }, {}] }),
      timezone: 'America/New_York',
      timezone_abbreviation: 'EDT',
      utc_offset_seconds: -14400,
    };
    const destination = {
      ...makeForecast({ hours: [{}, { pp: 90 }, {}] }),
      timezone: 'Europe/London',
      timezone_abbreviation: 'BST',
      utc_offset_seconds: 3600,
    };
    const result = evaluateVerdict(origin, destination, makeAir(), emptyReports);
    expect(result.actionWindow?.time).toBe('11:00 BST');
    expect(result.verdictText).toContain('11:00 BST');
  });

  it('passes the community consensus through untouched', () => {
    const consensus = {
      condition: 'RAIN',
      label: 'Raining Now',
      report_count: 3,
      latest_timestamp: '2026-06-01T09:50:00.000Z',
    };
    const result = evaluateVerdict(makeForecast({ hours: plainHours }), null, makeAir(), {
      ...emptyReports,
      consensus,
    });
    expect(result.communityConsensus).toEqual(consensus);
  });

  it('passes nearby photo reports through for the status viewer', () => {
    const reports = {
      ...emptyReports,
      reports: [{ id: 'rep_1', condition: 'CLEAR', photo_data: 'data:image/jpeg;base64,abc' }],
    };
    const result = evaluateVerdict(makeForecast({ hours: plainHours }), null, makeAir(), reports);
    expect(result.nearbyReports).toEqual(reports.reports);
  });

  it.each([
    ['sun', makeForecast({ hours: plainHours }), makeAir()],
    ['winter', makeForecast({ code: 71, hours: plainHours }), makeAir()],
    ['cold', makeForecast({ apparent: 5, hours: plainHours }), makeAir()],
    ['storm', makeForecast({ code: 95, hours: plainHours }), makeAir()],
    ['rain', makeForecast({ code: 61, hours: plainHours }), makeAir()],
    ['wind', makeForecast({ wind: 30, hours: plainHours }), makeAir()],
    ['dust', makeForecast({ hours: plainHours }), makeAir({ pm10: 160 })],
  ])('selects the %s weather scene', (kind, forecast, air) => {
    const result = evaluateVerdict(forecast, null, air, emptyReports);
    expect(result.scene.kind).toBe(kind);
    expect(result.moodTheme).toBe(result.scene.mood);
  });
});
