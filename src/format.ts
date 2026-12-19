import { getWeekdayOrder } from './calendar';
import { hasDateFields, hasTimeFields } from './time';
import { isTimeToken, tokenizePattern, type FormatToken } from './tokens';
import type { PlainDate, PlainDateTime, PlainTime, Weekday } from './types';
import { utcReferenceDate, utcReferenceDateTime } from './utc';

export type { FormatToken } from './tokens';

/**
 * Locale used when none is passed. A fixed default keeps server and client
 * renders identical; pass the user's locale explicitly when localising.
 */
export const DEFAULT_LOCALE = 'en-US';

/** Any value `format` can format: a civil date, a wall-clock time or a date-time. */
export type FormatValue = PlainDate | PlainTime | PlainDateTime;

/** Options accepted by `format` and `formatPlainDate`. */
export interface FormatOptions {
  /** BCP 47 language tag, for example `ru-RU` or `de-DE`. @default 'en-US' */
  readonly locale?: string;
}

/** Options accepted by `formatLocalized`. */
export interface LocalizedFormatOptions {
  /** BCP 47 language tag, for example `ru-RU` or `de-DE`. @default 'en-US' */
  readonly locale?: string;
  /** Localised date style from `Intl.DateTimeFormat`. Defaults to `medium` when no `timeStyle` is given. */
  readonly dateStyle?: 'full' | 'long' | 'medium' | 'short';
  /** Localised time style from `Intl.DateTimeFormat`. */
  readonly timeStyle?: 'full' | 'long' | 'medium' | 'short';
}

/** Length of a localised weekday label: `long` ("Monday"), `short` ("Mon") or `narrow` ("M"). */
export type WeekdayLabelStyle = 'long' | 'short' | 'narrow';

/** Options accepted by `getWeekdayLabels`. */
export interface WeekdayLabelsOptions {
  /** BCP 47 language tag. @default 'en-US' */
  readonly locale?: string;
  /** `long` ("Monday"), `short` ("Mon") or `narrow` ("M"). @default 'short' */
  readonly style?: WeekdayLabelStyle;
  /** First day of the week. Defaults to Monday (1). */
  readonly weekStartsOn?: Weekday;
}

/** A weekday value paired with its localised label. */
export interface WeekdayLabel {
  /** Day of the week the label belongs to (0 = Sunday). */
  readonly weekday: Weekday;
  /** Localised text, for example "Mon" or "пн". */
  readonly label: string;
}

const WEEKDAY_STYLES: Record<WeekdayLabelStyle, 'long' | 'short' | 'narrow'> = {
  long: 'long',
  short: 'short',
  narrow: 'narrow',
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function formatPart(
  locale: string,
  reference: Date,
  options: Intl.DateTimeFormatOptions,
  partType: Intl.DateTimeFormatPartTypes,
): string {
  const parts = getFormatter(locale, options).formatToParts(reference);
  return parts.find((part) => part.type === partType)?.value ?? '';
}

/** Names are formatted with a day present so languages with a genitive case (Russian "марта") use it. */
const NAMED_TOKENS: Partial<
  Record<FormatToken, { options: Intl.DateTimeFormatOptions; part: Intl.DateTimeFormatPartTypes }>
> = {
  MMMM: { options: { day: 'numeric', month: 'long' }, part: 'month' },
  MMM: { options: { day: 'numeric', month: 'short' }, part: 'month' },
  EEEE: { options: { weekday: 'long' }, part: 'weekday' },
  EEE: { options: { weekday: 'short' }, part: 'weekday' },
  EEEEE: { options: { weekday: 'narrow' }, part: 'weekday' },
};

function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/**
 * Localised day-period marker for an hour, such as "AM"/"PM" in English or
 * the locale's own marker. Used by the `a` token and by parsing.
 */
export function getDayPeriodName(locale: string, hour: number): string {
  const reference = utcReferenceDateTime(2026, 1, 15, hour, 0, 0, 0);
  const part = formatPart(locale, reference, { hour: 'numeric', hour12: true }, 'dayPeriod');
  if (part) return part;
  return hour < 12 ? 'AM' : 'PM';
}

function formatTimeToken(token: FormatToken, time: PlainTime, locale: string): string {
  const hour = time.hour;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  switch (token) {
    case 'HH':
      return pad(hour, 2);
    case 'H':
      return String(hour);
    case 'hh':
      return pad(hour12, 2);
    case 'h':
      return String(hour12);
    case 'mm':
      return pad(time.minute, 2);
    case 'm':
      return String(time.minute);
    case 'ss':
      return pad(time.second ?? 0, 2);
    case 's':
      return String(time.second ?? 0);
    case 'SSS':
      return pad(time.millisecond ?? 0, 3);
    case 'a':
      return getDayPeriodName(locale, hour);
    default:
      return token;
  }
}

function formatDateToken(
  token: FormatToken,
  date: PlainDate,
  locale: string,
  reference: Date,
): string {
  switch (token) {
    case 'yyyy':
      return pad(date.year, 4);
    case 'yy':
      return pad(date.year % 100, 2);
    case 'MM':
      return pad(date.month, 2);
    case 'M':
      return String(date.month);
    case 'dd':
      return pad(date.day, 2);
    case 'd':
      return String(date.day);
    default: {
      const named = NAMED_TOKENS[token];
      return named ? formatPart(locale, reference, named.options, named.part) : token;
    }
  }
}

/**
 * Formats a civil date, wall-clock time or date-time with a token pattern such
 * as `d MMMM yyyy`, `EEEE, MMM d` or `HH:mm`.
 *
 * Date tokens: `yyyy`, `yy`, `MMMM`, `MMM`, `MM`, `M`, `dd`, `d`, `EEEE`,
 * `EEE`, `EEEEE`. Time tokens: `HH`, `H`, `hh`, `h`, `mm`, `m`, `ss`, `s`,
 * `SSS`, `a`. Wrap literal text in single quotes: `d MMMM yyyy 'г.'`.
 *
 * Numeric tokens always use Latin digits and the pattern's punctuation; month,
 * weekday and day-period names come from `Intl` for the requested locale, so
 * no locale data needs to be bundled.
 *
 * @throws RangeError for unsupported tokens, unterminated quotes, an invalid
 * locale, or a pattern whose tokens need components the value does not have.
 */
export function format(value: FormatValue, pattern: string, options: FormatOptions = {}): string {
  const locale = options.locale ?? DEFAULT_LOCALE;
  // Resolve the locale up front so an invalid tag fails fast, even for numeric-only patterns.
  getFormatter(locale, { year: 'numeric' });

  const datePart: PlainDate | null = hasDateFields(value) ? value : null;
  const timePart = hasTimeFields(value) ? value : null;
  const reference = datePart
    ? utcReferenceDate(datePart.year, datePart.month, datePart.day)
    : utcReferenceDate(2026, 1, 15);

  let output = '';
  for (const part of tokenizePattern(pattern)) {
    if (part.type === 'literal') {
      output += part.value;
      continue;
    }
    const token = part.value;
    if (isTimeToken(token)) {
      if (!timePart) {
        throw new RangeError(
          `Pattern "${pattern}" needs time components; pass a PlainTime or PlainDateTime.`,
        );
      }
      output += formatTimeToken(token, timePart, locale);
    } else {
      if (!datePart) {
        throw new RangeError(
          `Pattern "${pattern}" needs date components; pass a PlainDate or PlainDateTime.`,
        );
      }
      output += formatDateToken(token, datePart, locale, reference);
    }
  }
  return output;
}

/**
 * Formats a civil date with a token pattern. Kept as the explicit date-only
 * name; time tokens are rejected because a `PlainDate` has no time components.
 *
 * @throws RangeError for unsupported tokens, unterminated quotes, an invalid
 * locale, or time tokens in the pattern.
 */
export function formatPlainDate(
  date: PlainDate,
  pattern: string,
  options: FormatOptions = {},
): string {
  return format(date, pattern, options);
}

/**
 * Formats a value with `Intl.DateTimeFormat` styles instead of a token pattern:
 * `formatLocalized(date, { locale: 'ru-RU', dateStyle: 'long' })`. When neither
 * style is given, `dateStyle: 'medium'` is used.
 *
 * @throws RangeError for an invalid locale or a style that needs components
 * the value does not have.
 */
export function formatLocalized(value: FormatValue, options: LocalizedFormatOptions = {}): string {
  const { locale = DEFAULT_LOCALE, dateStyle, timeStyle } = options;
  const datePart: PlainDate | null = hasDateFields(value) ? value : null;
  const timePart = hasTimeFields(value) ? value : null;
  const resolvedDateStyle = dateStyle ?? (timeStyle ? undefined : 'medium');
  if (resolvedDateStyle && !datePart) {
    throw new RangeError('dateStyle requires a value with date components.');
  }
  if (timeStyle && !timePart) {
    throw new RangeError('timeStyle requires a value with time components.');
  }

  const key = `${locale}|${resolvedDateStyle ?? ''}|${timeStyle ?? ''}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      ...(resolvedDateStyle ? { dateStyle: resolvedDateStyle } : {}),
      ...(timeStyle ? { timeStyle } : {}),
      timeZone: 'UTC',
    });
    formatterCache.set(key, formatter);
  }

  const year = datePart?.year ?? 2026;
  const month = datePart?.month ?? 1;
  const day = datePart?.day ?? 15;
  const hour = timePart?.hour ?? 0;
  const minute = timePart?.minute ?? 0;
  const second = timePart?.second ?? 0;
  const millisecond = timePart?.millisecond ?? 0;
  return formatter.format(
    utcReferenceDateTime(year, month, day, hour, minute, second, millisecond),
  );
}

/**
 * Localised weekday labels in display order, ready for a calendar header.
 * The order follows `weekStartsOn` (Monday by default).
 */
export function getWeekdayLabels(options: WeekdayLabelsOptions = {}): WeekdayLabel[] {
  const { locale = DEFAULT_LOCALE, style = 'short', weekStartsOn = 1 } = options;
  const intlWeekday = WEEKDAY_STYLES[style];

  // 2024-01-07 is a Sunday, so 7 + weekday lands on the requested day of that week.
  return getWeekdayOrder(weekStartsOn).map((weekday) => ({
    weekday,
    label: formatPart(
      locale,
      utcReferenceDate(2024, 1, 7 + weekday),
      { weekday: intlWeekday },
      'weekday',
    ),
  }));
}
