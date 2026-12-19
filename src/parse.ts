import { createPlainDate, isValidPlainDate } from './civil';
import { DEFAULT_LOCALE, getDayPeriodName } from './format';
import { createPlainTime, isValidPlainTime } from './time';
import { tokenizePattern, type FormatToken } from './tokens';
import type { PlainDate, PlainDateTime, PlainTime } from './types';
import { utcReferenceDate } from './utc';

/** Options accepted by `parse`, `parseDate`, `parsePlainDate`, `parseTime` and `parseDateTime`. */
export interface ParseOptions {
  /** BCP 47 language tag used to recognise month, weekday and day-period names. @default 'en-US' */
  readonly locale?: string;
}

/** What `parse` returns: a date, a time or a date-time depending on the pattern's tokens, or `null`. */
export type DateParseResult = PlainDate | PlainTime | PlainDateTime | null;

type ValueKind =
  'year' | 'month' | 'day' | 'weekday' | 'hour' | 'minute' | 'second' | 'millisecond' | 'dayPeriod';

type PatternKind = 'date' | 'time' | 'datetime';

interface PatternGroup {
  readonly kind: ValueKind;
  readonly token: FormatToken;
  readonly names?: ReadonlyMap<string, number>;
}

interface CompiledPattern {
  readonly regex: RegExp;
  readonly groups: readonly PatternGroup[];
  readonly kind: PatternKind;
}

const KIND_BY_TOKEN: Record<FormatToken, ValueKind> = {
  yyyy: 'year',
  yy: 'year',
  MMMM: 'month',
  MMM: 'month',
  MM: 'month',
  M: 'month',
  dd: 'day',
  d: 'day',
  EEEE: 'weekday',
  EEE: 'weekday',
  EEEEE: 'weekday',
  HH: 'hour',
  H: 'hour',
  hh: 'hour',
  h: 'hour',
  mm: 'minute',
  m: 'minute',
  ss: 'second',
  s: 'second',
  SSS: 'millisecond',
  a: 'dayPeriod',
};

/**
 * Two-digit years below 70 map to the 2000s and the rest to the 1900s,
 * following the POSIX pivot: 69 → 2069, 70 → 1970, 99 → 1999.
 */
const YEAR_PIVOT = 70;

const NUMERIC_SOURCES: Partial<Record<FormatToken, string>> = {
  yyyy: '(\\d{4})',
  yy: '(\\d{2})',
  MM: '(0[1-9]|1[0-2])',
  M: '(0?[1-9]|1[0-2])',
  dd: '(0[1-9]|[12]\\d|3[01])',
  d: '(0?[1-9]|[12]\\d|3[01])',
  HH: '([01]\\d|2[0-3])',
  H: '(2[0-3]|1\\d|0?\\d)',
  hh: '(0[1-9]|1[0-2])',
  h: '(0?[1-9]|1[0-2])',
  mm: '([0-5]\\d)',
  m: '([1-5]\\d|0?\\d)',
  ss: '([0-5]\\d)',
  s: '([1-5]\\d|0?\\d)',
  SSS: '(\\d{3})',
};

const MONTH_STYLE: Partial<Record<FormatToken, 'long' | 'short'>> = {
  MMMM: 'long',
  MMM: 'short',
};

const WEEKDAY_STYLE: Partial<Record<FormatToken, 'long' | 'short' | 'narrow'>> = {
  EEEE: 'long',
  EEE: 'short',
  EEEEE: 'narrow',
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\.+$/u, '').replace(/\s+/gu, ' ');
}

function nameSource(name: string): string {
  return escapeRegExp(name).replace(/ /g, '\\s+');
}

function alternationSource(names: Iterable<string>): string {
  // Longest first so "марта" is tried before "март".
  return [...names]
    .sort((a, b) => b.length - a.length)
    .map(nameSource)
    .join('|');
}

const monthNamesCache = new Map<string, ReadonlyMap<string, number>>();

function getMonthNames(locale: string, style: 'long' | 'short'): ReadonlyMap<string, number> {
  const key = `${locale}|${style}`;
  const cached = monthNamesCache.get(key);
  if (cached) return cached;

  const names = new Map<string, number>();
  // Accept both the form used with a day ("12 марта") and the standalone form ("март").
  const optionSets: Intl.DateTimeFormatOptions[] = [
    { day: 'numeric', month: style },
    { month: style },
  ];

  for (const options of optionSets) {
    const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
    for (let month = 1; month <= 12; month += 1) {
      const value = formatter
        .formatToParts(utcReferenceDate(2026, month, 15))
        .find((part) => part.type === 'month')?.value;
      if (!value) continue;
      const normalized = normalizeName(value);
      if (normalized.length > 0 && !names.has(normalized)) names.set(normalized, month);
    }
  }

  monthNamesCache.set(key, names);
  return names;
}

const weekdayNamesCache = new Map<string, readonly string[]>();

function getWeekdayNames(locale: string, style: 'long' | 'short' | 'narrow'): readonly string[] {
  const key = `${locale}|${style}`;
  const cached = weekdayNamesCache.get(key);
  if (cached) return cached;

  // 2024-01-07 is a Sunday, so the next seven days cover every weekday.
  const formatter = new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' });
  const names: string[] = [];
  for (let index = 0; index < 7; index += 1) {
    const value = formatter
      .formatToParts(utcReferenceDate(2024, 1, 7 + index))
      .find((part) => part.type === 'weekday')?.value;
    if (!value) continue;
    const normalized = normalizeName(value);
    if (normalized.length > 0 && !names.includes(normalized)) names.push(normalized);
  }

  weekdayNamesCache.set(key, names);
  return names;
}

const dayPeriodCache = new Map<string, ReadonlyMap<string, number>>();

/** Localised day-period markers mapped to 1 (after noon) or 0 (before noon). */
function getDayPeriods(locale: string): ReadonlyMap<string, number> {
  const cached = dayPeriodCache.get(locale);
  if (cached) return cached;

  const periods = new Map<string, number>();
  for (let hour = 0; hour < 24; hour += 1) {
    const normalized = normalizeName(getDayPeriodName(locale, hour));
    if (normalized.length > 0 && !periods.has(normalized)) {
      periods.set(normalized, hour >= 12 ? 1 : 0);
    }
  }
  dayPeriodCache.set(locale, periods);
  return periods;
}

const compiledCache = new Map<string, CompiledPattern>();

function compilePattern(pattern: string, locale: string): CompiledPattern {
  const key = `${locale}|${pattern}`;
  const cached = compiledCache.get(key);
  if (cached) return cached;

  // Validate the locale even for numeric-only patterns so bad tags fail fast.
  new Intl.DateTimeFormat(locale);

  const groups: PatternGroup[] = [];
  const seen = new Set<ValueKind>();
  let hourToken: FormatToken | null = null;
  let source = '';

  for (const part of tokenizePattern(pattern)) {
    if (part.type === 'literal') {
      source += escapeRegExp(part.value).replace(/ +/g, '\\s+');
      continue;
    }

    const token = part.value;
    const kind = KIND_BY_TOKEN[token];

    if (kind !== 'weekday' && seen.has(kind)) {
      throw new RangeError(`Pattern "${pattern}" repeats the ${kind} token.`);
    }
    seen.add(kind);

    if (kind === 'hour') hourToken = token;

    const numericSource = NUMERIC_SOURCES[token];
    if (numericSource) {
      source += numericSource;
      groups.push({ kind, token });
      continue;
    }

    const monthStyle = MONTH_STYLE[token];
    if (monthStyle) {
      const names = getMonthNames(locale, monthStyle);
      source += `((?:${alternationSource(names.keys())})\\.?)`;
      groups.push({ kind, token, names });
      continue;
    }

    const weekdayStyle = WEEKDAY_STYLE[token];
    if (weekdayStyle) {
      const names = getWeekdayNames(locale, weekdayStyle);
      source += `((?:${alternationSource(names)})\\.?)`;
      groups.push({ kind, token });
      continue;
    }

    if (kind === 'dayPeriod') {
      const periods = getDayPeriods(locale);
      source += `((?:${alternationSource(periods.keys())}))`;
      groups.push({ kind, token, names: periods });
      continue;
    }

    throw new RangeError(`Unsupported format token "${token}" in pattern "${pattern}".`);
  }

  const hasDateTokens =
    seen.has('year') || seen.has('month') || seen.has('day') || seen.has('weekday');
  const hasTimeTokens =
    seen.has('hour') ||
    seen.has('minute') ||
    seen.has('second') ||
    seen.has('millisecond') ||
    seen.has('dayPeriod');

  if (hasDateTokens && !(seen.has('year') && seen.has('month') && seen.has('day'))) {
    throw new RangeError(`Pattern "${pattern}" must contain a year, a month and a day token.`);
  }
  if (!hasDateTokens && !hasTimeTokens) {
    throw new RangeError(`Pattern "${pattern}" must contain date or time tokens.`);
  }
  if (seen.has('dayPeriod')) {
    if (!hourToken) {
      throw new RangeError(`Pattern "${pattern}" uses a day period token without an hour token.`);
    }
    if (hourToken === 'HH' || hourToken === 'H') {
      throw new RangeError(
        `Pattern "${pattern}" combines a 24-hour token with a day period token.`,
      );
    }
  }

  const kind: PatternKind = hasDateTokens ? (hasTimeTokens ? 'datetime' : 'date') : 'time';
  const compiled: CompiledPattern = {
    regex: new RegExp(`^${source}$`, 'iu'),
    groups,
    kind,
  };
  compiledCache.set(key, compiled);
  return compiled;
}

interface RawParseResult {
  readonly kind: PatternKind;
  readonly date: PlainDate | null;
  readonly time: PlainTime | null;
}

function parseRaw(input: string, pattern: string, options: ParseOptions): RawParseResult | null {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const { regex, groups, kind } = compilePattern(pattern, locale);
  const match = regex.exec(input.trim());
  if (!match) return null;

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;
  let hour: number | null = null;
  let hourToken: FormatToken | null = null;
  let minute: number | null = null;
  let second: number | null = null;
  let millisecond: number | null = null;
  let isPm: boolean | null = null;

  for (let index = 0; index < groups.length; index += 1) {
    const group = groups[index];
    const raw = match[index + 1];
    if (!group || raw === undefined) continue;

    switch (group.kind) {
      case 'year': {
        const value = Number(raw);
        year = group.token === 'yy' ? (value < YEAR_PIVOT ? 2000 : 1900) + value : value;
        break;
      }
      case 'month':
        month = group.names ? (group.names.get(normalizeName(raw)) ?? null) : Number(raw);
        break;
      case 'day':
        day = Number(raw);
        break;
      case 'hour':
        hour = Number(raw);
        hourToken = group.token;
        break;
      case 'minute':
        minute = Number(raw);
        break;
      case 'second':
        second = Number(raw);
        break;
      case 'millisecond':
        millisecond = Number(raw);
        break;
      case 'dayPeriod':
        isPm = (group.names?.get(normalizeName(raw)) ?? 0) === 1;
        break;
      case 'weekday':
        break;
    }
  }

  let date: PlainDate | null = null;
  if (kind !== 'time') {
    if (year === null || month === null || day === null) return null;
    if (!isValidPlainDate({ year, month, day })) return null;
    date = createPlainDate(year, month, day);
  }

  let time: PlainTime | null = null;
  if (kind !== 'date') {
    let resolvedHour = hour ?? 0;
    if ((hourToken === 'hh' || hourToken === 'h') && isPm !== null) {
      resolvedHour = (resolvedHour % 12) + (isPm ? 12 : 0);
    }
    const candidate = {
      hour: resolvedHour,
      minute: minute ?? 0,
      second: second ?? 0,
      millisecond: millisecond ?? 0,
    };
    if (!isValidPlainTime(candidate)) return null;
    time = createPlainTime(
      candidate.hour,
      candidate.minute,
      candidate.second,
      candidate.millisecond,
    );
  }

  return { kind, date, time };
}

/**
 * Parses an input string against the same token pattern that `format`
 * accepts. Returns a `PlainDate` for date-only patterns, a `PlainTime` for
 * time-only patterns and a `PlainDateTime` for patterns with both, or `null`
 * when the input does not match or describes an impossible value such as
 * 31 February or 25:00.
 *
 * Matching is anchored, surrounding whitespace is ignored, names are matched
 * case-insensitively for the locale, and runs of spaces in the input match
 * literal spaces in the pattern. Weekday tokens are validated as text but not
 * checked against the date.
 *
 * @throws RangeError for unsupported tokens, repeated value tokens, an
 * incomplete date, a 24-hour token combined with a day period, a missing
 * year/month/day token in a date pattern, or an invalid locale.
 */
export function parse(input: string, pattern: string, options: ParseOptions = {}): DateParseResult {
  const raw = parseRaw(input, pattern, options);
  if (!raw) return null;
  if (raw.kind === 'date') return raw.date;
  if (raw.kind === 'time') return raw.time;
  if (!raw.date || !raw.time) return null;
  return { ...raw.date, ...raw.time };
}

/**
 * Parses a date-only pattern into a `PlainDate`, or returns `null`. Throws a
 * `RangeError` when the pattern contains time tokens — use `parse` or
 * `parseDateTime` for those.
 */
export function parseDate(
  input: string,
  pattern: string,
  options: ParseOptions = {},
): PlainDate | null {
  const compiled = compilePattern(pattern, options.locale ?? DEFAULT_LOCALE);
  if (compiled.kind !== 'date') {
    throw new RangeError(
      `Pattern "${pattern}" is not a date-only pattern; use parse or parseDateTime.`,
    );
  }
  return parseRaw(input, pattern, options)?.date ?? null;
}

/**
 * Parses a time-only pattern such as `HH:mm` into a `PlainTime`, or returns
 * `null`. Throws a `RangeError` when the pattern contains date tokens.
 */
export function parseTime(
  input: string,
  pattern: string,
  options: ParseOptions = {},
): PlainTime | null {
  const compiled = compilePattern(pattern, options.locale ?? DEFAULT_LOCALE);
  if (compiled.kind !== 'time') {
    throw new RangeError(
      `Pattern "${pattern}" is not a time-only pattern; use parse for date and time patterns.`,
    );
  }
  return parseRaw(input, pattern, options)?.time ?? null;
}

/**
 * Parses a date pattern, optionally with time tokens, into a `PlainDateTime`,
 * or returns `null`. When the pattern has no time tokens the time defaults to
 * 00:00:00.000. Throws a `RangeError` for time-only patterns.
 */
export function parseDateTime(
  input: string,
  pattern: string,
  options: ParseOptions = {},
): PlainDateTime | null {
  const compiled = compilePattern(pattern, options.locale ?? DEFAULT_LOCALE);
  if (compiled.kind === 'time') {
    throw new RangeError(
      `Pattern "${pattern}" has no date tokens; use parseTime for time-only patterns.`,
    );
  }
  const raw = parseRaw(input, pattern, options);
  if (!raw?.date) return null;
  if (!raw.time) {
    return { ...raw.date, hour: 0, minute: 0, second: 0, millisecond: 0 };
  }
  return { ...raw.date, ...raw.time };
}

/** Alias of `parseDate`. */
export function parsePlainDate(
  input: string,
  pattern: string,
  options: ParseOptions = {},
): PlainDate | null {
  return parseDate(input, pattern, options);
}
