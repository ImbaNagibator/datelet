<div align="center">

<img src="https://raw.githubusercontent.com/ImbaNagibator/datelet/main/assets/banner.svg" alt="datelet — tiny Intl-native date engine" width="100%" />

[![npm version](https://img.shields.io/npm/v/datelet.svg?label=npm)](https://www.npmjs.com/package/datelet)
[![CI](https://github.com/ImbaNagibator/datelet/actions/workflows/ci.yml/badge.svg)](https://github.com/ImbaNagibator/datelet/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](./package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg)](./tsconfig.json)

**Dates in any language, 1.2 kB at a time.**

Format, strictly parse, compare and range dates in any locale — no locale files, no dependencies,
no time-zone surprises.

</div>

`datelet` is a small, tree-shakable date library for JavaScript and TypeScript. Month, weekday and
day-period names come straight from the platform's `Intl` implementation, so every locale works
without importing locale objects or shipping translation files. Dates are plain
`{ year, month, day }` objects — no ambient time zone, no clock — and the same token pattern
formats **and** strictly parses a value.

```bash
npm install datelet
# pnpm add datelet · yarn add datelet · bun add datelet
```

```ts
import { format, parseDate } from 'datelet';

const date = { year: 2026, month: 3, day: 12 };

format(date, 'd MMMM yyyy', { locale: 'ru-RU' }); // '12 марта 2026'
format(date, 'EEEE, MMMM d, yyyy', { locale: 'en-US' }); // 'Thursday, March 12, 2026'
format(date, 'd. MMMM yyyy', { locale: 'de-DE' }); // '12. März 2026'

parseDate('12 марта 2026', 'd MMMM yyyy', { locale: 'ru-RU' });
// { year: 2026, month: 3, day: 12 }
parseDate('31.02.2026', 'dd.MM.yyyy'); // null — impossible date
parseDate('2026-3-12', 'yyyy-MM-dd'); // null — strict padding
```

## Why you'll like it

- **Tiny where it matters.** 1.21 kB for `format`, 2.98 kB for `format + parse`, 6.55 kB for the whole
  engine — minified and brotli-compressed, with nothing else to install.
- **Any locale, zero locale bundles.** `12 марта 2026`, `12. März 2026`, `Thursday, March 12, 2026` —
  Russian genitive month names included. Pass any BCP 47 tag to `locale`.
- **Strict parsing that mirrors formatting.** The pattern that formats is the pattern that parses:
  impossible dates and times return `null`, padding is enforced when the token asks for it, and
  typed dates round-trip with `format`.
- **Civil dates by design.** A `PlainDate` is a calendar day with no time zone and no time of day,
  so month arithmetic clamps correctly (31 Jan + 1 month = 28/29 Feb) and DST can never make
  `differenceInDays` fractional.
- **Time, date-time and relative time.** `PlainTime` and `PlainDateTime` extend the same model;
  `formatRelativeTime` speaks seconds through years in any locale.
- **Works with Temporal.** Plain objects are structurally compatible with `Temporal.PlainDate`,
  `Temporal.PlainTime` and `Temporal.PlainDateTime`.
- **Zero runtime dependencies**, ESM + CJS + types, strict TypeScript.

## What you can build with it

- **Localised date inputs.** Get the locale's own pattern with `getDefaultFormatPattern('ru-RU')`
  → `'dd.MM.yyyy'`, format user text with the same pattern, and reject impossible values with
  `parseDate` / `parseTime`.
- **Dashboards and reports.** Ten inclusive range presets (`today`, `last7Days`, `thisMonth`,
  `last30Days`, …) computed from an explicit reference date, so results are deterministic and
  testable.
- **Booking and availability flows.** `validateRange` reports specific reasons — `too-short`,
  `too-long`, `contains-disabled`, `disabled` — and `nextRangeOnSelect` handles the two-click
  selection state.
- **Activity feeds and timelines.** `formatRelativeTime` turns a distance into localised words:
  `'2 дня назад'`, `'вчера'`, `'in 5 minutes'`.
- **Calendars.** `getMonthGrid` returns rectangular week grids with ISO week numbers, fixed six-week
  height and localised weekday labels.
- **Code that must run anywhere.** No dependencies, no global state, no clock reads except the
  explicitly named `today()` and `formatRelativeTime` without `base`.

## Time and date-time

```ts
import {
  format,
  formatLocalized,
  parseTime,
  parseDateTime,
  createPlainTime,
  addHours,
  toISODateTimeString,
} from 'datelet';

const time = createPlainTime(14, 7, 9, 250);
format(time, 'HH:mm:ss.SSS'); // '14:07:09.250'
format(time, 'h:mm a'); // '2:07 PM'
addHours(time, 11); // { hour: 1, minute: 7, second: 9, millisecond: 250 } — wraps around midnight

parseTime('2:07 PM', 'h:mm a'); // { hour: 14, minute: 7, second: 0, millisecond: 0 }
parseTime('24:00', 'HH:mm'); // null
getDefaultTimePattern('en-US'); // 'hh:mm a'
getDefaultTimePattern('ru-RU'); // 'HH:mm'

const meeting = parseDateTime('12 марта 2026 14:07', 'd MMMM yyyy HH:mm', { locale: 'ru-RU' });
// { year: 2026, month: 3, day: 12, hour: 14, minute: 7, second: 0, millisecond: 0 }
format(meeting, "d MMMM yyyy 'в' HH:mm", { locale: 'ru-RU' }); // '12 марта 2026 в 14:07'
toISODateTimeString(meeting); // '2026-03-12T14:07:00'

formatLocalized({ year: 2026, month: 3, day: 12 }, { locale: 'en-US', dateStyle: 'long' });
// 'March 12, 2026'
```

## Presets, ranges and constraints

```ts
import { getPresetRanges, validateRange, nextRangeOnSelect, createPlainDate } from 'datelet';

getPresetRanges(createPlainDate(2026, 12, 19), ['today', 'last7Days', 'thisMonth']);
// [{ name: 'today', range: … }, { name: 'last7Days', range: … }, { name: 'thisMonth', range: … }]

const limits = {
  minNights: 2,
  maxNights: 14,
  isDateDisabled: (date) => date.day === 16,
};

validateRange({ start: createPlainDate(2026, 12, 14), end: createPlainDate(2026, 12, 18) }, limits);
// { valid: false, reason: 'contains-disabled' }

nextRangeOnSelect({ start: null, end: null }, createPlainDate(2026, 12, 19));
// { range: { start: 19 Dec, end: null }, complete: false }
```

## Works with Temporal

`datelet` values are plain objects with numeric fields, so native Temporal values can be passed to
any function without an adapter:

```ts
const date = Temporal.PlainDate.from('2026-03-12');
format(date, 'd MMMM yyyy', { locale: 'ru-RU' }); // '12 марта 2026'

const time = Temporal.PlainTime.from('14:07');
format(time, 'HH:mm'); // '14:07'
```

Temporal provides the date types, but not token formatting and parsing, presets or range
validation. `datelet` adds those, works alongside Temporal, and still runs on browsers and Node
versions without it.

## Format and parse tokens

| Token                | Meaning                             | Example (`2026-03-12 14:07:09.250`) |
| -------------------- | ----------------------------------- | ----------------------------------- |
| `yyyy` `yy`          | Year, four or two digits            | `2026`, `26`                        |
| `MMMM` `MMM`         | Month name, wide or abbreviated     | `March`, `Mar` / «марта», «мар.»    |
| `MM` `M`             | Month number, padded or not         | `03`, `3`                           |
| `dd` `d`             | Day of month, padded or not         | `12`, `12`                          |
| `EEEE` `EEE` `EEEEE` | Weekday name, wide / short / narrow | `Thursday`, `Thu`, `T`              |
| `HH` `H`             | Hour, 24-hour clock, padded or not  | `14`, `14`                          |
| `hh` `h`             | Hour, 12-hour clock, padded or not  | `02`, `2`                           |
| `mm` `m`             | Minute, padded or not               | `07`, `7`                           |
| `ss` `s`             | Second, padded or not               | `09`, `9`                           |
| `SSS`                | Millisecond, three digits           | `250`                               |
| `a`                  | Localised day period from `Intl`    | `PM`                                |

Wrap literal text in single quotes: `"d MMMM yyyy 'г.'"`. Numeric tokens always produce Latin
digits and the pattern's punctuation; month names, weekday names and day periods come from `Intl`
for the requested locale.

## Why datelet

**No locale data to ship.** `Intl` already knows month and weekday names for hundreds of locales,
including grammatical forms such as the Russian genitive «12 марта». Nothing to import, nothing to
register.

**Parsing you can trust.** Parsing is anchored, strict about padding, case-insensitive for names
and rejects impossible dates and times — which is exactly what a typed date input needs. Locale
default patterns are one call away:

```ts
getDefaultFormatPattern('en-US'); // 'MM/dd/yyyy'
getDefaultFormatPattern('ru-RU'); // 'dd.MM.yyyy'
getDefaultFormatPattern('ja-JP'); // 'yyyy/MM/dd'
```

**Small, and only what you import.** Every function is a named export; a bundler keeps only what
you use. Measured with `size-limit`, minified and brotli-compressed:

| Import              | Size        |
| ------------------- | ----------- |
| `{ format }`        | **1.21 kB** |
| `{ format, parse }` | **2.98 kB** |
| everything          | **6.55 kB** |

### How it compares

- **date-fns** — needs a locale object per language for names and is built around native `Date`;
  `datelet` gets names from `Intl` for any locale and works on civil dates.
- **dayjs** — localisation, strict parsing, ISO weeks and ranges come as plugins or files to
  import; `datelet` includes strict token parsing, ISO weeks, presets and range rules in
  tree-shakable functions.
- **Luxon / Moment** — full date-time frameworks with their own object models; `datelet` is a small
  toolkit you can import function by function, starting at 1.2 kB.
- **Temporal** — provides the date types but not token formatting/parsing, presets or range
  validation. `datelet` adds those and works both alongside Temporal and on older runtimes.

## API at a glance

**Format & parse:** `format`, `formatLocalized`, `formatPlainDate`, `parse`, `parseDate`,
`parseDateTime`, `parseTime`, `parsePlainDate`, `getDefaultFormatPattern`, `getDefaultTimePattern`,
`getWeekdayLabels`, `FORMAT_TOKENS`.

**Civil dates:** `createPlainDate`, `isValidPlainDate`, `addDays`, `addWeeks`, `addMonths`,
`addYears`, `differenceInDays`, `differenceInWeeks`, `differenceInMonths`, `differenceInYears`,
`comparePlainDate`, `isSameDay`, `isSamePlainDate`, `isBeforePlainDate`, `isAfterPlainDate`,
`minDate`, `maxDate`, `today`, `toISODateString`, `fromISODateString`, `plainDateFromDate`,
`dateFromPlainDate`, `toEpochDay`, `fromEpochDay`, `isLeapYear`, `daysInMonth`.

**Calendar:** `getWeekday`, `getWeekdayOrder`, `startOfWeek`, `endOfWeek`, `startOfMonth`,
`endOfMonth`, `startOfYear`, `endOfYear`, `startOfQuarter`, `endOfQuarter`, `getQuarter`,
`getDayOfYear`, `isWeekend`, `isSameMonth`, `isSameWeek`, `isSameYear`, `eachDay`, `getISOWeekNumber`,
`getISOWeekYear`, `getMonthGrid`.

**Time & date-time:** `createPlainTime`, `createPlainDateTime`, `isValidPlainTime`,
`isValidPlainDateTime`, `comparePlainTime`, `isSamePlainTime`, `addHours`, `addMinutes`,
`addSeconds`, `toISOTimeString`, `fromISOTimeString`, `toISODateTimeString`,
`fromISODateTimeString`.

**Relative time:** `formatRelativeTime` — seconds through years, localised by `Intl.RelativeTimeFormat`.

**Presets & ranges:** `PRESET_NAMES`, `getPresetRange`, `getPresetRanges` (`today`, `yesterday`,
`last7Days`, `last30Days`, `thisWeek`, `lastWeek`, `thisMonth`, `lastMonth`, `thisYear`,
`lastYear`), `validateRange`, `isRangeAllowed`, `isDateAllowed`, `isDateInRange`, `clampDate`,
`normalizeRange`, `countNights`, `getRangeDays`, `nextRangeOnSelect`.

Every export is documented with JSDoc in the [source](./src) — types, examples and edge cases
included.

## Reliability

- 234 unit tests, run on every pull request under four time zones: `UTC`, `Europe/Moscow`,
  `America/New_York` and `Asia/Kathmandu` (+05:45).
- Package checks: `publint`, `@arethetypeswrong/cli`, `size-limit` budgets for tree-shaken imports.
- No runtime dependencies, no global state, no clock reads except the explicitly named convenience
  functions (`today()` and `formatRelativeTime` without `base`).

## Roadmap

- [ ] Time zones and DST-safe conversions: `ZonedDateTime` helpers, `formatInTimeZone`
- [ ] Even smaller format/parse entries
- [ ] Codemods and guides for migrating from date-fns, dayjs, Luxon and Moment

Ideas and bug reports are welcome in [Issues](https://github.com/ImbaNagibator/datelet/issues).

## Contributing

```bash
pnpm install
pnpm test        # unit tests
pnpm build       # ESM + CJS + types
pnpm run size    # bundle size budgets
```

Please run `pnpm lint`, `pnpm typecheck` and `pnpm format:check` before opening a pull request.
User-facing changes need a changeset (`pnpm changeset`); merging to `main` versions the package and
publishes it to npm automatically.

## License

[MIT](./LICENSE) © Dmitriy Zhuk
