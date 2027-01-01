import { stripStega } from '@eldrajs/theme-core/stega';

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

/** Which weekday it is where the shop is. */
export function weekdayAt(date: Date, timeZone: string | undefined): Weekday {
  const name = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone }).format(date);
  return name.toLowerCase() as Weekday;
}
