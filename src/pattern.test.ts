import { describe, expect, it } from 'vitest';
import { createPlainDate } from './civil';
import { format } from './format';
import { parseDate, parseTime } from './parse';
import { getDefaultFormatPattern, getDefaultTimePattern } from './pattern';
import { createPlainTime } from './time';

describe('getDefaultFormatPattern', () => {
  it('derives the numeric date pattern from the locale', () => {
    expect(getDefaultFormatPattern()).toBe('MM/dd/yyyy');
    expect(getDefaultFormatPattern('en-US')).toBe('MM/dd/yyyy');
    expect(getDefaultFormatPattern('ru-RU')).toBe('dd.MM.yyyy');
    expect(getDefaultFormatPattern('de-DE')).toBe('dd.MM.yyyy');
    expect(getDefaultFormatPattern('ja-JP')).toBe('yyyy/MM/dd');
    expect(getDefaultFormatPattern('en-GB')).toBe('dd/MM/yyyy');
  });

  it('caches per locale and falls back for an invalid locale', () => {
    expect(getDefaultFormatPattern('ru-RU')).toBe('dd.MM.yyyy');
    expect(getDefaultFormatPattern('not a locale!!')).toBe('yyyy-MM-dd');
  });

  it('produces a pattern that formats and parses dates in every locale', () => {
    const date = createPlainDate(2026, 3, 12);
    for (const locale of ['en-US', 'ru-RU', 'de-DE', 'ja-JP', 'fr-FR']) {
      const pattern = getDefaultFormatPattern(locale);
      const text = format(date, pattern, { locale });
      expect(parseDate(text, pattern, { locale })).toEqual(date);
    }
  });
});

describe('getDefaultTimePattern', () => {
  it('derives the time pattern from the locale', () => {
    expect(getDefaultTimePattern()).toBe('hh:mm a');
    expect(getDefaultTimePattern('en-US')).toBe('hh:mm a');
    expect(getDefaultTimePattern('ru-RU')).toBe('HH:mm');
    expect(getDefaultTimePattern('de-DE')).toBe('HH:mm');
    expect(getDefaultTimePattern('en-GB')).toBe('HH:mm');
  });

  it('caches per locale and falls back for an invalid locale', () => {
    expect(getDefaultTimePattern('ru-RU')).toBe('HH:mm');
    expect(getDefaultTimePattern('not a locale!!')).toBe('HH:mm');
  });

  it('produces a pattern that formats and parses times in every locale', () => {
    const time = createPlainTime(14, 7, 0, 0);
    for (const locale of ['en-US', 'ru-RU', 'de-DE', 'ja-JP']) {
      const pattern = getDefaultTimePattern(locale);
      const text = format(time, pattern, { locale });
      expect(parseTime(text, pattern, { locale })).toEqual(time);
    }
  });
});
