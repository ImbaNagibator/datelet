const REFERENCE = new Date(Date.UTC(2026, 9, 22, 12));
const TIME_REFERENCE = new Date(Date.UTC(2026, 9, 22, 13, 45, 0));
const patternCache = new Map<string, string>();
const timePatternCache = new Map<string, string>();

/**
 * Derives a numeric token pattern from the locale's two-digit date format:
 * `MM/dd/yyyy` for en-US, `dd.MM.yyyy` for ru-RU, `yyyy/MM/dd` for ja-JP.
 * Falls back to `yyyy-MM-dd` when the locale is invalid or produces an
 * unexpected shape.
 */
export function getDefaultFormatPattern(locale = 'en-US'): string {
  const cached = patternCache.get(locale);
  if (cached) return cached;

  let pattern = '';
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'UTC',
    }).formatToParts(REFERENCE);

    for (const part of parts) {
      if (part.type === 'year') pattern += 'yyyy';
      else if (part.type === 'month') pattern += 'MM';
      else if (part.type === 'day') pattern += 'dd';
      else if (part.type === 'literal') {
        // Keep separators only: stray letters would be read as format tokens.
        pattern += part.value.replace(/[A-Za-z]/g, '').replace(/[\u202f\u00a0]/g, ' ');
      }
    }
  } catch {
    pattern = '';
  }

  pattern = pattern.replace(/^[\s.,/-]+|[\s.,/-]+$/g, '');
  if (!pattern.includes('yyyy') || !pattern.includes('MM') || !pattern.includes('dd')) {
    pattern = 'yyyy-MM-dd';
  }

  patternCache.set(locale, pattern);
  return pattern;
}

/**
 * Derives a time token pattern from the locale's two-digit time format:
 * `HH:mm` for ru-RU or de-DE, `hh:mm a` for en-US. Falls back to `HH:mm` when
 * the locale is invalid or produces an unexpected shape.
 */
export function getDefaultTimePattern(locale = 'en-US'): string {
  const cached = timePatternCache.get(locale);
  if (cached) return cached;

  let pattern = '';
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }).formatToParts(TIME_REFERENCE);

    for (const part of parts) {
      if (part.type === 'hour') pattern += part.value === '13' ? 'HH' : 'hh';
      else if (part.type === 'minute') pattern += 'mm';
      else if (part.type === 'dayPeriod') pattern += 'a';
      else if (part.type === 'literal') {
        // Keep separators only: stray letters would be read as format tokens.
        pattern += part.value.replace(/[A-Za-z]/g, '').replace(/[\u202f\u00a0]/g, ' ');
      }
    }
  } catch {
    pattern = '';
  }

  pattern = pattern.replace(/^[\s.,/-]+|[\s.,/-]+$/g, '').replace(/\s+/g, ' ');
  if (!pattern.includes('HH') && !pattern.includes('hh')) pattern = 'HH:mm';
  if (!pattern.includes('mm')) pattern = 'HH:mm';
  if (pattern.includes('a') && !pattern.includes('hh')) pattern = 'HH:mm';

  timePatternCache.set(locale, pattern);
  return pattern;
}
