import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, addMonths, fromValue, monthGrid, toDate, toIso } from '../dateMath';

const d = (year: number, month: number, day: number) => ({ year, month, day });
let previous: string | undefined;

beforeAll(() => {
  previous = process.env.TZ;
  process.env.TZ = 'America/New_York';
});
afterAll(() => {
  if (previous === undefined) delete process.env.TZ;
  else process.env.TZ = previous;
});

describe('around the March 2026 daylight-saving change (8 March, New York)', () => {
  it('runs in New York', () => {
    expect(new Date(2026, 2, 8, 12).getTimezoneOffset()).toBe(240);
    expect(new Date(2026, 2, 1, 12).getTimezoneOffset()).toBe(300);
  });

  it('steps days across the change without losing or repeating one', () => {
    expect(addDays(d(2026, 3, 7), 1)).toEqual(d(2026, 3, 8));
    expect(addDays(d(2026, 3, 8), 1)).toEqual(d(2026, 3, 9));
    expect(addDays(d(2026, 3, 1), 14)).toEqual(d(2026, 3, 15));
    expect(addMonths(d(2026, 2, 8), 1)).toEqual(d(2026, 3, 8));
  });

  it('lists every day of March once, in order', () => {
    const days = monthGrid(2026, 3, 0).flat();
    const keys = days.map((x) => toIso(x));
    expect(new Set(keys).size).toBe(42);
    expect(keys[0]).toBe('2026-03-01');
    for (let i = 1; i < days.length; i++) expect(days[i]).toEqual(addDays(days[i - 1]!, 1));
  });

  it('keeps the calendar date through a Date and back', () => {
    for (const day of [7, 8, 9]) {
      expect(fromValue(toDate(d(2026, 3, day)))).toEqual(d(2026, 3, day));
    }
    expect(fromValue(new Date(2026, 2, 8, 0, 0))).toEqual(d(2026, 3, 8));
  });
});
