export interface CalendarDate {
  year: number;
  /** 1 to 12 */
  month: number;
  day: number;
}

export interface TimeOfDay {
  hour: number;
  minute: number;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

// Day arithmetic goes through UTC so a daylight-saving change never adds or loses a day.
const utcMs = (d: CalendarDate): number => {
  const date = new Date(0);
  date.setUTCFullYear(d.year, d.month - 1, d.day);
  return date.getTime();
};

const fromUtc = (ms: number): CalendarDate => {
  const date = new Date(ms);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};

const DAY_MS = 86_400_000;

export const daysInMonth = (year: number, month: number): number =>
  fromUtc(utcMs({ year, month: month + 1, day: 0 })).day;

const isReal = (d: CalendarDate): boolean =>
  Number.isInteger(d.year) &&
  d.year >= 1 &&
  d.month >= 1 &&
  d.month <= 12 &&
  d.day >= 1 &&
  d.day <= daysInMonth(d.year, d.month);

export function isValidDate(d: CalendarDate): boolean {
  return isReal(d);
}

export function fromValue(v: Date | string | null | undefined): CalendarDate | null {
  if (v == null) return null;
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    return { year: v.getFullYear(), month: v.getMonth() + 1, day: v.getDate() };
  }
  const m = ISO.exec(v.trim());
  if (!m) return null;
  if (m[4] !== undefined && !isTime(m[4], m[5]!, m[6])) return null;
  const d = { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  return isReal(d) ? d : null;
}

/** `YYYY-MM-DD`, optionally `THH:mm` or `THH:mm:ss`. */
const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/;

const isTime = (hour: string, minute: string, second?: string): boolean =>
  Number(hour) <= 23 && Number(minute) <= 59 && (second === undefined || Number(second) <= 59);

/** The time of day a value carries: a `Date`'s local hours and minutes, or an ISO string's `THH:mm`. */
export function timeFromValue(v: Date | string | null | undefined): TimeOfDay | undefined {
  if (v == null) return undefined;
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return undefined;
    return { hour: v.getHours(), minute: v.getMinutes() };
  }
  if (!fromValue(v)) return undefined;
  const m = ISO.exec(v.trim())!;
  return m[4] === undefined ? undefined : { hour: Number(m[4]), minute: Number(m[5]) };
}

export function toDate(d: CalendarDate, time?: TimeOfDay): Date {
  const date = new Date(2000, 0, 1, time?.hour ?? 0, time?.minute ?? 0, 0, 0);
  date.setFullYear(d.year, d.month - 1, d.day);
  return date;
}

export function toIso(d: CalendarDate, time?: TimeOfDay): string {
  const day = `${pad(d.year, 4)}-${pad(d.month)}-${pad(d.day)}`;
  return time ? `${day}T${pad(time.hour)}:${pad(time.minute)}` : day;
}

export function compare(a: CalendarDate, b: CalendarDate): -1 | 0 | 1 {
  const x = a.year * 10_000 + a.month * 100 + a.day;
  const y = b.year * 10_000 + b.month * 100 + b.day;
  return x < y ? -1 : x > y ? 1 : 0;
}

export function addDays(d: CalendarDate, n: number): CalendarDate {
  return fromUtc(utcMs(d) + n * DAY_MS);
}

/** The first day of the week `d` is in. `weekStart`: 0 Sunday to 6 Saturday. */
export function startOfWeek(d: CalendarDate, weekStart: number): CalendarDate {
  return addDays(d, -((new Date(utcMs(d)).getUTCDay() - weekStart + 7) % 7));
}

export function addMonths(d: CalendarDate, n: number): CalendarDate {
  const index = d.year * 12 + (d.month - 1) + n;
  const year = Math.floor(index / 12);
  const month = (((index % 12) + 12) % 12) + 1;
  return { year, month, day: Math.min(d.day, daysInMonth(year, month)) };
}

/** Six weeks of seven days, including the days of the neighbouring months. `weekStart`: 0 Sunday to 6 Saturday. */
export function monthGrid(year: number, month: number, weekStart: number): CalendarDate[][] {
  const first = { year, month, day: 1 };
  const weekday = new Date(utcMs(first)).getUTCDay();
  const lead = (weekday - weekStart + 7) % 7;
  const start = addDays(first, -lead);
  return Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i))
  );
}

export function isWithin(
  d: CalendarDate,
  min?: CalendarDate | null,
  max?: CalendarDate | null
): boolean {
  if (min && compare(d, min) < 0) return false;
  if (max && compare(d, max) > 0) return false;
  return true;
}

export function today(): CalendarDate {
  return fromValue(new Date())!;
}
