import type { EldraLocationOpening, EldraOpeningHours } from './types';

const DAYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;
const MINUTES_IN_A_DAY = 24 * 60;

/** What a place keeps open on `date` (`YYYY-MM-DD`): its hours, `[]` when it is closed all day, and
 *  the note of a date that has other hours than its weekday. */
export function openingOn(
  hours: EldraOpeningHours | null | undefined,
  date: string
): { opening: EldraLocationOpening[]; note?: Readonly<Record<string, string>> } {
  const special = (hours?.exceptions ?? []).filter((entry) => entry.date === date);
  if (special.length > 0) {
    const note = special.find((entry) => entry.note !== undefined)?.note;
    return {
      opening: special.flatMap(({ closed, opens, closes }) =>
        closed !== true && opens && closes ? [{ opens, closes }] : []
      ),
      ...(note === undefined ? {} : { note }),
    };
  }
  const day = DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return {
    opening: (hours?.weekly ?? []).flatMap((entry) =>
      entry.day === day ? [{ opens: entry.opens, closes: entry.closes }] : []
    ),
  };
}

/**
 * Whether a place is open at `now`, by the clock where it is, and until when. `null` for a place
 * without opening hours: nothing is known then, which is not "closed". Ask it in the visitor's
 * browser, since a page made earlier is as old as the time it was made.
 */
export function openingNow(
  place: { openingHours?: EldraOpeningHours | null; timeZone?: string },
  now: Date = new Date()
): { open: boolean; closes?: string } | null {
  const hours = place.openingHours;
  if (!hours || ((hours.weekly ?? []).length === 0 && (hours.exceptions ?? []).length === 0)) {
    return null;
  }
  const { date, minutes } = clockAt(now, place.timeZone);
  for (const [day, past] of [
    [date, 0],
    [dayBefore(date), MINUTES_IN_A_DAY],
  ] as const) {
    for (const { opens, closes } of openingOn(hours, day).opening) {
      const from = minutesOf(opens);
      const to = minutesOf(closes) + (minutesOf(closes) <= from ? MINUTES_IN_A_DAY : 0);
      if (minutes + past >= from && minutes + past < to) return { open: true, closes };
    }
  }
  return { open: false };
}

function minutesOf(time: string): number {
  const [hour = '', minute = ''] = time.split(':');
  return Number(hour) * 60 + Number(minute);
}

function dayBefore(date: string): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() - 1);
  return at.toISOString().slice(0, 10);
}

function clockAt(now: Date, timeZone: string | undefined): { date: string; minutes: number } {
  const options = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  } as const;
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat('en-US', { ...options, timeZone: timeZone || undefined });
  } catch {
    format = new Intl.DateTimeFormat('en-US', options);
  }
  const part = Object.fromEntries(
    format.formatToParts(now).map(({ type, value }) => [type, value])
  ) as Record<string, string>;
  return {
    date: `${part.year}-${part.month}-${part.day}`,
    minutes: Number(part.hour) * 60 + Number(part.minute),
  };
}
