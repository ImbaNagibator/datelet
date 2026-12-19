import { describe, expect, it } from 'vitest';
import { createPlainDate, differenceInDays, toISODateString } from './civil';
import { PRESET_NAMES, getPresetRange, getPresetRanges, type PresetName } from './presets';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);
const range = (start: string, end: string) => ({ start, end });
const formatRange = (value: {
  start: { year: number; month: number; day: number };
  end: { year: number; month: number; day: number };
}) => ({
  start: toISODateString(value.start),
  end: toISODateString(value.end),
});

describe('getPresetRange', () => {
  // 2026-12-19 is a Saturday.
  const today = d(2026, 12, 19);

  it.each([
    ['today', '2026-12-19', '2026-12-19'],
    ['yesterday', '2026-12-18', '2026-12-18'],
    ['last7Days', '2026-12-13', '2026-12-19'],
    ['last30Days', '2026-11-20', '2026-12-19'],
    ['thisWeek', '2026-12-14', '2026-12-20'],
    ['lastWeek', '2026-12-07', '2026-12-13'],
    ['thisMonth', '2026-12-01', '2026-12-31'],
    ['lastMonth', '2026-11-01', '2026-11-30'],
    ['thisYear', '2026-01-01', '2026-12-19'],
    ['lastYear', '2025-01-01', '2025-12-31'],
  ] as const)('%s → %s … %s', (name, expectedStart, expectedEnd) => {
    expect(formatRange(getPresetRange(name, today))).toEqual(range(expectedStart, expectedEnd));
  });

  it('follows the configured first day of the week', () => {
    expect(formatRange(getPresetRange('thisWeek', today, { weekStartsOn: 0 }))).toEqual(
      range('2026-12-13', '2026-12-19'),
    );
    expect(formatRange(getPresetRange('lastWeek', today, { weekStartsOn: 0 }))).toEqual(
      range('2026-12-06', '2026-12-12'),
    );
    expect(formatRange(getPresetRange('lastWeek', today, { weekStartsOn: 6 }))).toEqual(
      range('2026-12-12', '2026-12-18'),
    );
  });

  it('crosses the turn of the year correctly', () => {
    const newYear = d(2026, 1, 2); // Friday
    expect(formatRange(getPresetRange('last7Days', newYear))).toEqual(
      range('2025-12-27', '2026-01-02'),
    );
    expect(formatRange(getPresetRange('thisWeek', newYear))).toEqual(
      range('2025-12-29', '2026-01-04'),
    );
    expect(formatRange(getPresetRange('lastWeek', newYear))).toEqual(
      range('2025-12-22', '2025-12-28'),
    );
    expect(formatRange(getPresetRange('lastMonth', newYear))).toEqual(
      range('2025-12-01', '2025-12-31'),
    );
    expect(formatRange(getPresetRange('thisYear', newYear))).toEqual(
      range('2026-01-01', '2026-01-02'),
    );
    expect(formatRange(getPresetRange('lastYear', newYear))).toEqual(
      range('2025-01-01', '2025-12-31'),
    );
  });

  it('handles leap and non-leap February as lastMonth', () => {
    expect(formatRange(getPresetRange('lastMonth', d(2024, 3, 15)))).toEqual(
      range('2024-02-01', '2024-02-29'),
    );
    expect(formatRange(getPresetRange('lastMonth', d(2025, 3, 15)))).toEqual(
      range('2025-02-01', '2025-02-28'),
    );
  });

  it('always produces ordered, inclusive ranges', () => {
    for (const name of PRESET_NAMES) {
      const result = getPresetRange(name, today);
      expect(differenceInDays(result.end, result.start)).toBeGreaterThanOrEqual(0);
    }
    const last7 = getPresetRange('last7Days', today);
    const last30 = getPresetRange('last30Days', today);
    expect(differenceInDays(last7.end, last7.start)).toBe(6);
    expect(differenceInDays(last30.end, last30.start)).toBe(29);
  });

  it('throws for an unknown preset name', () => {
    expect(() => getPresetRange('tomorrow' as PresetName, today)).toThrow(RangeError);
  });
});

describe('getPresetRanges', () => {
  it('returns every preset in the declared order by default', () => {
    const presets = getPresetRanges(d(2026, 12, 19));
    expect(presets.map((preset) => preset.name)).toEqual([...PRESET_NAMES]);
    expect(presets[0]).toEqual({
      name: 'today',
      range: { start: d(2026, 12, 19), end: d(2026, 12, 19) },
    });
  });

  it('respects a custom subset and its order', () => {
    const presets = getPresetRanges(d(2026, 12, 19), ['thisMonth', 'today'], {
      weekStartsOn: 0,
    });
    expect(presets.map((preset) => preset.name)).toEqual(['thisMonth', 'today']);
    expect(formatRange(presets[0]!.range)).toEqual(range('2026-12-01', '2026-12-31'));
  });

  it('returns an empty list for an empty selection', () => {
    expect(getPresetRanges(d(2026, 12, 19), [])).toEqual([]);
  });
});
