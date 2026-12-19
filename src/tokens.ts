/**
 * Tokens understood by `format` and `parse`. Date tokens cover the calendar
 * date; time tokens cover the wall-clock time on a `PlainTime` or
 * `PlainDateTime`.
 */
export const FORMAT_TOKENS = [
  'yyyy',
  'yy',
  'MMMM',
  'MMM',
  'MM',
  'M',
  'dd',
  'd',
  'EEEE',
  'EEE',
  'EEEEE',
  'HH',
  'H',
  'hh',
  'h',
  'mm',
  'm',
  'ss',
  's',
  'SSS',
  'a',
] as const;

/** One of the tokens understood by the format and parse functions. */
export type FormatToken = (typeof FORMAT_TOKENS)[number];

export type PatternPart =
  | { readonly type: 'literal'; readonly value: string }
  | { readonly type: 'token'; readonly value: FormatToken };

const DATE_TOKEN_LIST: readonly FormatToken[] = [
  'yyyy',
  'yy',
  'MMMM',
  'MMM',
  'MM',
  'M',
  'dd',
  'd',
  'EEEE',
  'EEE',
  'EEEEE',
];

const TIME_TOKEN_LIST: readonly FormatToken[] = [
  'HH',
  'H',
  'hh',
  'h',
  'mm',
  'm',
  'ss',
  's',
  'SSS',
  'a',
];

const DATE_TOKEN_SET: ReadonlySet<string> = new Set(DATE_TOKEN_LIST);
const TIME_TOKEN_SET: ReadonlySet<string> = new Set(TIME_TOKEN_LIST);
const TOKEN_SET: ReadonlySet<string> = new Set(FORMAT_TOKENS);

/** Whether `token` reads a calendar-date component (year, month or day). */
export function isDateToken(token: FormatToken): boolean {
  return DATE_TOKEN_SET.has(token);
}

/** Whether `token` reads a wall-clock time component. */
export function isTimeToken(token: FormatToken): boolean {
  return TIME_TOKEN_SET.has(token);
}

function isAsciiLetter(char: string | undefined): boolean {
  if (char === undefined) return false;
  const code = char.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

/**
 * Splits a format pattern into literal text and tokens. Runs of ASCII letters
 * must be a known token (so typos like `YYYY` fail loudly instead of being
 * printed verbatim). Text containing letters is wrapped in single quotes;
 * double single quotes produce a literal quote.
 */
export function tokenizePattern(pattern: string): PatternPart[] {
  const parts: PatternPart[] = [];
  let literal = '';

  const flushLiteral = () => {
    if (literal.length > 0) {
      parts.push({ type: 'literal', value: literal });
      literal = '';
    }
  };

  let index = 0;
  while (index < pattern.length) {
    const char = pattern[index];

    if (char === "'") {
      if (pattern[index + 1] === "'") {
        literal += "'";
        index += 2;
        continue;
      }

      index += 1;
      let closed = false;
      while (index < pattern.length) {
        if (pattern[index] === "'") {
          if (pattern[index + 1] === "'") {
            literal += "'";
            index += 2;
            continue;
          }
          index += 1;
          closed = true;
          break;
        }
        literal += pattern[index];
        index += 1;
      }
      if (!closed) {
        throw new RangeError(`Unterminated quoted literal in pattern "${pattern}".`);
      }
      continue;
    }

    if (isAsciiLetter(char)) {
      flushLiteral();
      let end = index;
      while (end < pattern.length && isAsciiLetter(pattern[end])) end += 1;
      const run = pattern.slice(index, end);
      if (!TOKEN_SET.has(run)) {
        throw new RangeError(`Unsupported format token "${run}" in pattern "${pattern}".`);
      }
      parts.push({ type: 'token', value: run as FormatToken });
      index = end;
      continue;
    }

    literal += char;
    index += 1;
  }

  flushLiteral();
  return parts;
}
