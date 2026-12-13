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
  const t = /\s+(\d{1,2}):(\d{2})$/.exec(rest);
  if (t) {
    time = { hour: Number(t[1]), minute: Number(t[2]) };
    if (time.hour > 23 || time.minute > 59) return null;
    rest = rest.slice(0, t.index);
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
