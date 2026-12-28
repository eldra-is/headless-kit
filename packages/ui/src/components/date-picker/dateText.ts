import { dateTimeFormat } from '@eldrajs/sdk/format/date';
import { addMonths, daysInMonth, isValidDate, type CalendarDate, type TimeOfDay } from './dateMath';

export type { CalendarDate };

export type DateSegment = 'day' | 'month' | 'year';
export type DateOrder = DateSegment[];
export type TextSegment = DateSegment | 'hour' | 'minute';

const SAMPLE = Date.UTC(2026, 11, 13);

const parts = (locale: string): Intl.DateTimeFormatPart[] =>
  dateTimeFormat(locale, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(
    SAMPLE
  );

export function dateOrder(locale: string): DateOrder {
  const order: DateOrder = [];
  for (const p of parts(locale)) {
    if (p.type === 'day' || p.type === 'month' || p.type === 'year') order.push(p.type);
  }
  return order;
}

export function separator(locale: string): string {
  const literal = parts(locale)
    .find((p) => p.type === 'literal')
    ?.value.trim();
  return literal && /^[./-]$/.test(literal) ? literal : '.';
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

export function formatText(d: CalendarDate | null, locale: string, time?: TimeOfDay): string {
  if (!d) return '';
  const value = { day: pad(d.day), month: pad(d.month), year: pad(d.year, 4) };
  const text = dateOrder(locale)
    .map((s) => value[s])
    .join(separator(locale));
  return time ? `${text} ${pad(time.hour)}:${pad(time.minute)}` : text;
}

export function parseText(
  text: string,
  locale: string
): { date: CalendarDate; time?: TimeOfDay } | null {
  let rest = text.trim();
  // A pasted ISO date (YYYY-MM-DD) reads the same whatever the locale order.
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T(\d{1,2}):(\d{2}))?$/.exec(rest);
  if (iso) {
    const date = { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) };
    if (!isValidDate(date)) return null;
    if (iso[4] === undefined) return { date };
    const isoTime = { hour: Number(iso[4]), minute: Number(iso[5]) };
    if (isoTime.hour > 23 || isoTime.minute > 59) return null;
    return { date, time: isoTime };
  }
  let time: TimeOfDay | undefined;
  const at = rest.search(/\s\d{1,2}:\d{2}$/);
  if (at !== -1) {
    const [hour, minute] = rest.slice(at + 1).split(':');
    time = { hour: Number(hour), minute: Number(minute) };
    if (time.hour > 23 || time.minute > 59) return null;
    rest = rest.slice(0, at).trimEnd();
  }
  const pieces = rest.split(/[./\-\s]+/).filter(Boolean);
  if (pieces.length !== 3 || !pieces.every((p) => /^\d+$/.test(p))) return null;
  const order = dateOrder(locale);
  const value = {} as Record<DateSegment, number>;
  for (let i = 0; i < 3; i++) {
    const piece = pieces[i]!;
    const segment = order[i]!;
    if (segment === 'year') {
      if (piece.length === 2) value.year = 2000 + Number(piece);
      else if (piece.length === 4) value.year = Number(piece);
      else return null;
    } else {
      if (piece.length > 2) return null;
      value[segment] = Number(piece);
    }
  }
  const date = { year: value.year, month: value.month, day: value.day };
  if (!isValidDate(date)) return null;
  return time ? { date, time } : { date };
}

/** The segment the caret is in or right after; `null` when the text holds no digits. */
export function segmentAt(text: string, caret: number, locale: string): TextSegment | null {
  const order: TextSegment[] = [...dateOrder(locale), 'hour', 'minute'];
  const runs = [...text.matchAll(/\d+/g)];
  if (runs.length === 0) return null;
  let index = runs.findIndex((m) => caret <= m.index + m[0].length);
  if (index === -1) index = runs.length - 1;
  return order[index] ?? null;
}

export function stepSegment(d: CalendarDate, segment: TextSegment, delta: number): CalendarDate {
  if (segment === 'day') {
    const length = daysInMonth(d.year, d.month);
    return { ...d, day: ((((d.day - 1 + delta) % length) + length) % length) + 1 };
  }
  if (segment === 'month') {
    const month = ((((d.month - 1 + delta) % 12) + 12) % 12) + 1;
    return { year: d.year, month, day: Math.min(d.day, daysInMonth(d.year, month)) };
  }
  if (segment === 'year') return addMonths(d, delta * 12);
  return d;
}

// --- the segmented field ---------------------------------------------------------------------------

export type FieldKind = 'date' | 'datetime' | 'time';

export interface FieldSegment {
  key: TextSegment;
  start: number;
  end: number;
}

export interface FieldLayout {
  segments: FieldSegment[];
  /** The empty field: each segment's placeholder letters between the separators (`dd.mm.yyyy`). */
  template: string;
}

/** The letters an empty segment shows, one per digit (`dd`, `mm`, `yyyy`, `hh`, `mm`). */
export type SegmentLetters = Record<TextSegment, string>;

const WIDTH: Record<TextSegment, number> = { day: 2, month: 2, year: 4, hour: 2, minute: 2 };

const fit = (letters: string, width: number): string =>
  (letters + letters.slice(-1).repeat(width)).slice(0, width);

/** Where each segment sits in the field's text, in the locale's order. */
export function fieldLayout(locale: string, kind: FieldKind, letters: SegmentLetters): FieldLayout {
  const parts: (TextSegment | string)[] = [];
  if (kind !== 'time') {
    const sep = separator(locale);
    dateOrder(locale).forEach((segment, i) => {
      if (i > 0) parts.push(sep);
      parts.push(segment);
    });
    if (kind === 'datetime') parts.push(' ');
  }
  if (kind !== 'date') parts.push('hour', ':', 'minute');
  const segments: FieldSegment[] = [];
  let template = '';
  for (const part of parts) {
    if (part in WIDTH) {
      const key = part as TextSegment;
      segments.push({ key, start: template.length, end: template.length + WIDTH[key] });
      template += fit(letters[key], WIDTH[key]);
    } else {
      template += part;
    }
  }
  return { segments, template };
}

/** The digits typed in each segment, or `null` when the text is not the layout's shape. */
export function readSegments(text: string, layout: FieldLayout): string[] | null {
  if (text.length !== layout.template.length) return null;
  const digits: string[] = [];
  let at = 0;
  for (const { start, end } of layout.segments) {
    if (text.slice(at, start) !== layout.template.slice(at, start)) return null;
    const piece = text.slice(start, end);
    const typed = /^\d*/.exec(piece)![0];
    if (piece.slice(typed.length) !== layout.template.slice(start + typed.length, end)) return null;
    digits.push(typed);
    at = end;
  }
  return text.slice(at) === layout.template.slice(at) ? digits : null;
}

/** The field's text for the digits typed in each segment, the rest its placeholder letters. */
export function writeSegments(digits: string[], layout: FieldLayout): string {
  let text = layout.template;
  layout.segments.forEach(({ start, end }, i) => {
    const typed = (digits[i] ?? '').slice(0, end - start);
    text = text.slice(0, start) + typed + text.slice(start + typed.length);
  });
  return text;
}

/** The segment a caret position falls in: the first that ends at or after it. */
export function segmentIndexAt(layout: FieldLayout, caret: number): number {
  const index = layout.segments.findIndex((segment) => caret <= segment.end);
  return index === -1 ? layout.segments.length - 1 : index;
}

/** Whether a first digit can only start a two-digit value with a leading zero (`4` in a day). */
export function needsNoSecondDigit(key: TextSegment, digit: number): boolean {
  const most: Partial<Record<TextSegment, number>> = { day: 3, month: 1, hour: 2, minute: 5 };
  const first = most[key];
  return first !== undefined && digit > first;
}

// --- typing into segments --------------------------------------------------------------------------

export interface TypingState {
  /** The digits typed in each segment. */
  digits: string[];
  /** The segment being typed in. */
  index: number;
  /** Whether the next digit replaces the segment's digits rather than adding to them. */
  fresh: boolean;
  /**
   * What the last key left behind. `moved`: a digit filled its segment and moved on by itself, so
   * the separator typed after it has nothing left to do. `separated`: a separator was just typed,
   * so a space after it (`3. 6. 2027`) is part of it.
   */
  gap: 'none' | 'moved' | 'separated';
}

const widthOf = ({ start, end }: FieldSegment): number => end - start;

/** The state after one digit or separator, and whether that digit filled its segment. */
export function typeKey(
  state: TypingState,
  key: string,
  { segments }: FieldLayout
): TypingState & { filled: boolean } {
  const { index } = state;
  const digits = [...state.digits];
  const segment = segments[index]!;
  const width = widthOf(segment);
  const current = digits[index] ?? '';
  const last = index === segments.length - 1;

  if (!/\d/.test(key)) {
    const spent = state.gap === 'moved' || (state.gap === 'separated' && /\s/.test(key));
    if (spent) return { ...state, gap: 'separated', filled: false };
    if (current === '' || last) return { ...state, filled: false };
    if (current.length === 1 && width === 2) digits[index] = `0${current}`;
    return { digits, index: index + 1, fresh: true, gap: 'separated', filled: false };
  }

  let typed = state.fresh || current.length >= width ? key : current + key;
  if (typed.length === 1 && needsNoSecondDigit(segment.key, Number(key))) typed = `0${key}`;
  digits[index] = typed;
  const filled = typed.length === width;
  const moves = filled && !last;
  return {
    digits,
    index: moves ? index + 1 : index,
    fresh: filled,
    gap: moves ? 'moved' : 'none',
    filled,
  };
}

/** The keys typed since a segment was chosen, and the field as it was before them. */
export interface TypedRun {
  start: number;
  before: string[];
  keys: string;
}

/**
 * A whole value typed with a segment other than the first selected, read from the first segment
 * instead: `30062027` typed on the year is 30 June 2027, not the year 3006 and then the year 2027.
 * `null` until the last key completes the value, and for keys the segments they were typed in could
 * hold. A date and time with date separators is complete with its year; the time typed after it
 * follows on. Digits alone must be as many as the value has, so a year typed twice (`20272028`) stays
 * a year. A time needs its colon: `1530` on the minutes is 15 minutes and then 30.
 */
export function readRun(run: TypedRun, layout: FieldLayout): TypingState | null {
  const { segments } = layout;
  const last = segments.length - 1;
  if (run.start === 0) return null;
  if (/^\d+$/.test(run.keys)) {
    const width = segments.reduce((sum, segment) => sum + widthOf(segment), 0);
    if (segments[0]!.key === 'hour' || run.keys.length !== width) return null;
  }

  let typed: TypingState = { digits: run.before, index: run.start, fresh: true, gap: 'none' };
  let full = false;
  let overflowed = false;
  for (const key of run.keys) {
    if (typed.index === last && (full || !/\d/.test(key))) overflowed = true;
    const next = typeKey(typed, key, layout);
    if (typed.index === last && next.filled) full = true;
    typed = next;
  }
  if (!overflowed) return null;

  const dateEnd = segments.findIndex((segment) => segment.key === 'hour') - 1;
  const end = dateEnd >= 0 && /[./-]/.test(run.keys) ? dateEnd : last;
  let whole: TypingState = { digits: run.before, index: 0, fresh: true, gap: 'none' };
  let complete = false;
  for (const key of run.keys) {
    if (complete) return null;
    const next = typeKey(whole, key, layout);
    complete = whole.index === end && next.filled;
    whole = next;
  }
  return complete ? whole : null;
}
