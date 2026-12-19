import { describe, expect, it } from 'vitest';
import { createPlainDate } from './civil';
import { formatPlainDate } from './format';
import { parsePlainDate } from './parse';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);

describe('parsePlainDate', () => {
  describe('numeric patterns', () => {
    it('parses ISO dates and ignores surrounding whitespace', () => {
      expect(parsePlainDate('2026-03-12', 'yyyy-MM-dd')).toEqual(d(2026, 3, 12));
      expect(parsePlainDate('  2026-03-12  ', 'yyyy-MM-dd')).toEqual(d(2026, 3, 12));
    });

    it('is strict about padding when the token asks for it', () => {
      expect(parsePlainDate('2026-3-12', 'yyyy-MM-dd')).toBeNull();
      expect(parsePlainDate('5.3.2026', 'dd.MM.yyyy')).toBeNull();
      expect(parsePlainDate('05.03.2026', 'dd.MM.yyyy')).toEqual(d(2026, 3, 5));
    });

    it('accepts optional leading zeros for single-letter tokens', () => {
      expect(parsePlainDate('5.3.2026', 'd.M.yyyy')).toEqual(d(2026, 3, 5));
      expect(parsePlainDate('05.03.2026', 'd.M.yyyy')).toEqual(d(2026, 3, 5));
    });

    it('applies the POSIX pivot to two-digit years', () => {
      expect(parsePlainDate('12/03/26', 'dd/MM/yy')).toEqual(d(2026, 3, 12));
      expect(parsePlainDate('01/01/69', 'dd/MM/yy')).toEqual(d(2069, 1, 1));
      expect(parsePlainDate('01/01/70', 'dd/MM/yy')).toEqual(d(1970, 1, 1));
      expect(parsePlainDate('31/12/99', 'dd/MM/yy')).toEqual(d(1999, 12, 31));
    });

    it('returns null for impossible dates and out-of-range components', () => {
      expect(parsePlainDate('31.02.2026', 'dd.MM.yyyy')).toBeNull();
      expect(parsePlainDate('29.02.2025', 'dd.MM.yyyy')).toBeNull();
      expect(parsePlainDate('2026-13-01', 'yyyy-MM-dd')).toBeNull();
      expect(parsePlainDate('2026-00-10', 'yyyy-MM-dd')).toBeNull();
      expect(parsePlainDate('2026-01-32', 'yyyy-MM-dd')).toBeNull();
      expect(parsePlainDate('0000-01-01', 'yyyy-MM-dd')).toBeNull();
      expect(parsePlainDate('abc', 'yyyy-MM-dd')).toBeNull();
      expect(parsePlainDate('', 'yyyy-MM-dd')).toBeNull();
    });

    it('accepts leap days in leap years', () => {
      expect(parsePlainDate('29.02.2024', 'dd.MM.yyyy')).toEqual(d(2024, 2, 29));
      expect(parsePlainDate('2000-02-29', 'yyyy-MM-dd')).toEqual(d(2000, 2, 29));
    });
  });

  describe('month names', () => {
    it('parses English month names case-insensitively', () => {
      expect(parsePlainDate('March 12, 2026', 'MMMM d, yyyy')).toEqual(d(2026, 3, 12));
      expect(parsePlainDate('march 12, 2026', 'MMMM d, yyyy')).toEqual(d(2026, 3, 12));
      expect(parsePlainDate('Mar 5, 2026', 'MMM d, yyyy')).toEqual(d(2026, 3, 5));
      expect(parsePlainDate('Foo 12, 2026', 'MMMM d, yyyy')).toBeNull();
    });

    it('tolerates extra whitespace between parts', () => {
      expect(parsePlainDate('March   12,   2026', 'MMMM d, yyyy')).toEqual(d(2026, 3, 12));
    });

    it('parses Russian genitive, nominative and abbreviated month names', () => {
      expect(parsePlainDate('12 марта 2026', 'd MMMM yyyy', { locale: 'ru-RU' })).toEqual(
        d(2026, 3, 12),
      );
      expect(parsePlainDate('12 март 2026', 'd MMMM yyyy', { locale: 'ru-RU' })).toEqual(
        d(2026, 3, 12),
      );
      expect(parsePlainDate('12 мар. 2026', 'd MMM yyyy', { locale: 'ru-RU' })).toEqual(
        d(2026, 3, 12),
      );
      expect(parsePlainDate('12 мар 2026', 'd MMM yyyy', { locale: 'ru-RU' })).toEqual(
        d(2026, 3, 12),
      );
    });

    it('handles quoted literals in the pattern', () => {
      const options = { locale: 'ru-RU' };
      expect(parsePlainDate('12 марта 2026 г.', "d MMMM yyyy 'г.'", options)).toEqual(
        d(2026, 3, 12),
      );
      expect(parsePlainDate('12 марта 2026', "d MMMM yyyy 'г.'", options)).toBeNull();
    });

    it('parses German month names with a literal dot', () => {
      expect(parsePlainDate('12. März 2026', 'd. MMMM yyyy', { locale: 'de-DE' })).toEqual(
        d(2026, 3, 12),
      );
      expect(parsePlainDate('12. märz 2026', 'd. MMMM yyyy', { locale: 'de-DE' })).toEqual(
        d(2026, 3, 12),
      );
    });

    it('rejects a month name that does not fit the pattern style', () => {
      expect(parsePlainDate('12 марта 2026', 'd MMM yyyy', { locale: 'ru-RU' })).toBeNull();
    });
  });

  describe('weekday tokens', () => {
    it('matches weekday names and lets them be ignored for the value', () => {
      expect(parsePlainDate('Thursday, 12 March 2026', 'EEEE, d MMMM yyyy')).toEqual(
        d(2026, 3, 12),
      );
      expect(
        parsePlainDate('четверг, 12 марта 2026', 'EEEE, d MMMM yyyy', { locale: 'ru-RU' }),
      ).toEqual(d(2026, 3, 12));
      expect(parsePlainDate('Monday, 12 March 2026', 'EEEE, d MMMM yyyy')).toEqual(d(2026, 3, 12));
      expect(parsePlainDate('Funday, 12 March 2026', 'EEEE, d MMMM yyyy')).toBeNull();
    });
  });

  describe('round-trips with formatPlainDate', () => {
    it.each([
      ['en-US', 'EEEE, MMMM d, yyyy', d(2026, 3, 12)],
      ['en-US', 'MMM d, yyyy', d(2024, 2, 29)],
      ['ru-RU', "EEEE, d MMMM yyyy 'г.'", d(2026, 3, 12)],
      ['ru-RU', 'd MMM yyyy', d(2026, 12, 31)],
      ['de-DE', 'EEEE, d. MMMM yyyy', d(2026, 3, 12)],
      ['fr-FR', 'EEEE d MMMM yyyy', d(2026, 3, 12)],
      ['en-GB', 'dd/MM/yyyy', d(2026, 1, 1)],
    ])('%s with "%s"', (locale, pattern, date) => {
      const formatted = formatPlainDate(date, pattern, { locale });
      expect(parsePlainDate(formatted, pattern, { locale })).toEqual(date);
    });
  });

  describe('invalid patterns', () => {
    it('requires year, month and day tokens', () => {
      expect(() => parsePlainDate('03 2026', 'MM yyyy')).toThrow(RangeError);
      expect(() => parsePlainDate('12', 'dd')).toThrow(RangeError);
    });

    it('rejects repeated value tokens', () => {
      expect(() => parsePlainDate('12 12 2026', 'dd dd yyyy')).toThrow(RangeError);
      expect(() => parsePlainDate('2026 2026-03-12', 'yyyy yyyy-MM-dd')).toThrow(RangeError);
    });

    it('rejects unsupported tokens and unterminated quotes', () => {
      expect(() => parsePlainDate('2026-03-12', 'YYYY-MM-dd')).toThrow(RangeError);
      expect(() => parsePlainDate('12:00', 'HH:mm')).toThrow(RangeError);
      expect(() => parsePlainDate('2026-03-12', "yyyy-MM-dd 'x")).toThrow(RangeError);
    });
  });
});
