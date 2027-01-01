import { stripStega } from '@eldrajs/theme-core/stega';
import { calendarDayIn } from '../composables/useRegionalFormat';

export const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;
export type Weekday = (typeof WEEKDAYS)[number];
/** What a merchant writes for each day: "08:00 - 18:00", or nothing when the shop is closed. */
export type WeekHours = Partial<Record<Weekday, string>>;

const RANGE = /^((?:[01]?\d|2[0-3]):[0-5]\d)\s*[-–]\s*((?:[01]?\d|2[0-3]):[0-5]\d)$/;

/** The opening and closing time of one day, or `null` for a text that is no such range. */
export function timesOf(text: string | undefined): { opens: string; closes: string } | null {
  const [, opens, closes] = RANGE.exec(stripStega(text ?? '').trim()) ?? [];
  if (opens === undefined || closes === undefined) return null;
  return { opens: opens.padStart(5, '0'), closes: closes.padStart(5, '0') };
}

/** A day as it is written out: its times, the text as it is when it is no range, `null` when closed. */
export function writtenHours(text: string | undefined): string | null {
  const times = timesOf(text);
  if (times !== null) return `${times.opens} - ${times.closes}`;
  return stripStega(text ?? '').trim() === '' ? null : text!.trim();
}

/** The week with days of the same hours that follow each other put together. */
export function groupedDays(
  hours: WeekHours
): Array<{ from: Weekday; to: Weekday; hours: string | null }> {
  const groups: Array<{ from: Weekday; to: Weekday; hours: string | null }> = [];
  for (const day of WEEKDAYS) {
    const written = writtenHours(hours[day]);
    const last = groups.at(-1);
    if (last !== undefined && last.hours === written) last.to = day;
    else groups.push({ from: day, to: day, hours: written });
  }
  return groups;
}

export const hasHours = (hours: WeekHours): boolean =>
  WEEKDAYS.some((day) => writtenHours(hours[day]) !== null);

/** One day with other hours than its weekday's, or closed when it has none. */
export interface SpecialDay {
  date: string;
  hours: string;
  name: string;
}

/** The special days that have a date, one for each date, in the order they come. */
export function specialDays(
  entries: ReadonlyArray<{ date?: string; hours?: string; name?: string }>,
  timeZone: string | undefined
): SpecialDay[] {
  const byDate = new Map<string, SpecialDay>();
  for (const { date, hours, name } of entries) {
    const day = calendarDayIn(stripStega(date ?? '').trim(), timeZone).slice(0, 10);
    if (Number.isNaN(Date.parse(`${day}T00:00:00Z`)) || byDate.has(day)) continue;
    byDate.set(day, { date: day, hours: hours ?? '', name: name ?? '' });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Which weekday it is where the shop is. */
export function weekdayAt(date: Date, timeZone: string | undefined): Weekday {
  const name = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone }).format(date);
  return name.toLowerCase() as Weekday;
}

/** The date where the shop is, as `YYYY-MM-DD`. */
export function dateAt(date: Date, timeZone: string | undefined): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const [year, month, day] = ['year', 'month', 'day'].map(
    (type) => parts.find((part) => part.type === type)?.value
  );
  return `${year}-${month}-${day}`;
}
