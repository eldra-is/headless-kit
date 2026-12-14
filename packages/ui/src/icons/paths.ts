/**
 * Inline SVG path data for a handful of Tabler icons this package draws directly rather than
 * depending on `@tabler/icons-vue` at runtime (the same decision `StockBadge.vue`'s own comment
 * records for `Button`'s spinner) — copied verbatim from `@tabler/icons-vue`'s "outline" 24x24
 * viewBox icons, MIT licensed. Each consumer keeps its own stroke width; only the path data (the
 * one thing that must stay byte-identical to read as the same icon) lives here, shared rather than
 * duplicated — `StockBadge`'s `low`/`error` icon and `EmptyState`'s own `error` default icon are
 * the same `alert-triangle` glyph.
 */
export const ALERT_TRIANGLE_PATHS = [
  'M12 9v4',
  'M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0',
  'M12 16h.01',
];

/** `circle-check`: `Notice`'s `success` default (the same glyph `Toast` and `StockBadge` draw). */
export const CIRCLE_CHECK_PATHS = ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', 'M9 12l2 2l4 -4'];

/** `info-circle`: `Notice`'s `info` default (the same glyph `Toast`'s `info` draws). */
export const INFO_CIRCLE_PATHS = [
  'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0',
  'M12 9h.01',
  'M11 12h1v4h1',
];

/** `alert-circle`: `Notice`'s `danger` default (the same glyph `Toast`'s `danger` draws). */
export const ALERT_CIRCLE_PATHS = ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', 'M12 8v4', 'M12 16h.01'];

/** `check`: a completed step's mark in `StepIndicator`. */
export const CHECK_PATHS = ['M5 12l5 5l10 -10'];

/** `chevron-left`: `DateCalendar`'s previous month. */
export const CHEVRON_LEFT_PATHS = ['M15 6l-6 6l6 6'];

/** `chevron-right`: `DateCalendar`'s next month. */
export const CHEVRON_RIGHT_PATHS = ['M9 6l6 6l-6 6'];

/** `calendar`: `DatePicker`'s calendar button. */
export const CALENDAR_PATHS = [
  'M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12',
  'M16 3v4',
  'M8 3v4',
  'M4 11h16',
  'M11 15h1',
  'M12 15v3',
];

/** `calendar-week`: `DatePicker`'s calendar button, at the start of the field. */
export const CALENDAR_WEEK_PATHS = [
  'M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12',
  'M16 3v4',
  'M8 3v4',
  'M4 11h16',
  'M7 14h.013',
  'M10.01 14h.005',
  'M13.01 14h.005',
  'M16.015 14h.005',
  'M13.015 17h.005',
  'M7.01 17h.005',
  'M10.01 17h.005',
];

/** `calendar-up`: back from a month, year or time view to the calendar. */
export const CALENDAR_UP_PATHS = [
  'M12.5 21h-6.5a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v5',
  'M16 3v4',
  'M8 3v4',
  'M4 11h16',
  'M19 22v-6',
  'M22 19l-3 -3l-3 3',
];

/** `clock`: `DatePicker`'s button to its time view. */
export const CLOCK_PATHS = ['M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0', 'M12 7v5l3 3'];

/** `chevron-up`: the time view's step up. */
export const CHEVRON_UP_PATHS = ['M6 15l6 -6l6 6'];

/** `chevron-down`: the time view's step down. */
export const CHEVRON_DOWN_PATHS = ['M6 9l6 6l6 -6'];

/** `x`: `DatePicker`'s clear button (the glyph `Input`'s clear button draws). */
export const X_PATHS = ['M18 6l-12 12', 'M6 6l12 12'];
