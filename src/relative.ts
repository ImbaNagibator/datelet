import { DEFAULT_LOCALE } from './format';
import { hasTimeFields } from './time';
import type { PlainDate, PlainDateTime } from './types';
import { utcReferenceDateTime } from './utc';

/** Options accepted by `formatRelativeTime`. */
export interface RelativeTimeOptions {
  /** BCP 47 language tag, for example `ru-RU`. @default 'en-US' */
  readonly locale?: string;
  /**
   * Reference moment to compare against. Defaults to the current local date
   * and time of the running JavaScript environment.
   */
  readonly base?: PlainDate | PlainDateTime;
  /** Phrasing style passed to `Intl.RelativeTimeFormat`. @default 'long' */
  readonly style?: 'long' | 'short' | 'narrow';
  /**
   * `auto` uses words such as "yesterday", "today" or "tomorrow" where the
   * locale has them; `always` always uses a numeric value. @default 'auto'
   */
  readonly numeric?: 'always' | 'auto';
}

interface RelativeValue {
  readonly value: number;
  readonly unit: Intl.RelativeTimeFormatUnit;
}

const MS_PER_DAY = 86_400_000;

const formatterCache = new Map<string, Intl.RelativeTimeFormat>();

function getFormatter(
  locale: string,
  style: 'long' | 'short' | 'narrow',
  numeric: 'always' | 'auto',
): Intl.RelativeTimeFormat {
  const key = `${locale}|${style}|${numeric}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, { style, numeric });
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function toUtcMs(value: PlainDate | PlainDateTime, includeTime: boolean): number {
  const time = includeTime && hasTimeFields(value) ? value : null;
  return utcReferenceDateTime(
    value.year,
    value.month,
    value.day,
    time?.hour ?? 0,
    time?.minute ?? 0,
    time?.second ?? 0,
    time?.millisecond ?? 0,
  ).getTime();
}

function currentLocalDate(): PlainDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

function currentPlainDateTime(): PlainDateTime {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
    second: now.getSeconds(),
    millisecond: now.getMilliseconds(),
  };
}

function pickDateUnit(days: number): RelativeValue {
  const absDays = Math.abs(days);
  if (absDays < 7) return { value: days, unit: 'day' };
  if (absDays < 30) return { value: Math.round(days / 7), unit: 'week' };
  const months = Math.round(days / 30.436875);
  if (Math.abs(months) < 12) return { value: months, unit: 'month' };
  return { value: Math.round(days / 365.2425), unit: 'year' };
}

function pickDateTimeUnit(diffMs: number): RelativeValue {
  const seconds = Math.round(diffMs / 1000);
  if (Math.abs(seconds) < 60) return { value: seconds, unit: 'second' };
  const minutes = Math.round(diffMs / 60_000);
  if (Math.abs(minutes) < 60) return { value: minutes, unit: 'minute' };
  const hours = Math.round(diffMs / 3_600_000);
  if (Math.abs(hours) < 24) return { value: hours, unit: 'hour' };
  return pickDateUnit(Math.round(diffMs / MS_PER_DAY));
}

/**
 * Formats how far a date or date-time is from a reference moment, using
 * `Intl.RelativeTimeFormat` so every locale works without bundled strings:
 * "2 days ago", "вчера", "in 3 hours".
 *
 * The unit is chosen automatically from the distance: seconds, minutes and
 * hours for date-times; days, weeks, months and years for civil dates. Pass
 * `base` to make the output deterministic, or omit it to compare with the
 * current local moment.
 *
 * @throws RangeError for an invalid locale.
 */
export function formatRelativeTime(
  target: PlainDate | PlainDateTime,
  options: RelativeTimeOptions = {},
): string {
  const { locale = DEFAULT_LOCALE, base, style = 'long', numeric = 'auto' } = options;
  const formatter = getFormatter(locale, style, numeric);

  let relative: RelativeValue;
  if (hasTimeFields(target)) {
    const baseMs = base
      ? toUtcMs(base, hasTimeFields(base))
      : toUtcMs(currentPlainDateTime(), true);
    relative = pickDateTimeUnit(toUtcMs(target, true) - baseMs);
  } else {
    const baseDate: PlainDate = base ?? currentLocalDate();
    const diffDays = Math.round((toUtcMs(target, false) - toUtcMs(baseDate, false)) / MS_PER_DAY);
    relative = pickDateUnit(diffDays);
  }

  return formatter.format(relative.value === 0 ? 0 : relative.value, relative.unit);
}
