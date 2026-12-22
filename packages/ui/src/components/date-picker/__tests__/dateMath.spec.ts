import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  compare,
  fromValue,
  isWithin,
  monthGrid,
  startOfWeek,
  timeFromValue,
  toDate,
  toIso,
  today,
} from '../dateMath';

const d = (year: number, month: number, day: number) => ({ year, month, day });

describe('startOfWeek', () => {
  it('is the day itself on the week start, else the one before it, across a year', () => {
    expect(startOfWeek(d(2026, 12, 28), 1)).toEqual(d(2026, 12, 28));
    expect(startOfWeek(d(2027, 1, 3), 1)).toEqual(d(2026, 12, 28));
    expect(startOfWeek(d(2027, 1, 3), 0)).toEqual(d(2027, 1, 3));
    expect(startOfWeek(d(2027, 1, 1), 6)).toEqual(d(2026, 12, 26));
  });
});

describe('monthGrid', () => {
  it('starts on Monday 30 Nov for December 2026 with weekStart 1', () => {
    const grid = monthGrid(2026, 12, 1);
    expect(grid).toHaveLength(6);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid[0]![0]).toEqual(d(2026, 11, 30));
    expect(grid[5]![6]).toEqual(d(2027, 1, 10));
  });

  it('starts on Sunday 29 Nov with weekStart 0', () => {
    expect(monthGrid(2026, 12, 0)[0]![0]).toEqual(d(2026, 11, 29));
  });

  it('starts on the 1st when it falls on the week start', () => {
    expect(monthGrid(2026, 6, 1)[0]![0]).toEqual(d(2026, 6, 1));
  });
});

describe('addMonths / addDays', () => {
  it('clamps the month end', () => {
    expect(addMonths(d(2026, 1, 31), 1)).toEqual(d(2026, 2, 28));
    expect(addMonths(d(2028, 1, 31), 1)).toEqual(d(2028, 2, 29));
    expect(addMonths(d(2026, 12, 13), 1)).toEqual(d(2027, 1, 13));
    expect(addMonths(d(2026, 1, 15), -2)).toEqual(d(2025, 11, 15));
  });

  it('adds days across month and year ends', () => {
    expect(addDays(d(2026, 12, 31), 1)).toEqual(d(2027, 1, 1));
    expect(addDays(d(2026, 3, 1), -1)).toEqual(d(2026, 2, 28));
  });
});

describe('fromValue / toIso', () => {
  it('round-trips a date', () => {
    const v = fromValue('2026-12-13');
    expect(v).toEqual(d(2026, 12, 13));
    expect(toIso(v!)).toBe('2026-12-13');
  });

  it('round-trips a date with time', () => {
    expect(fromValue('2026-12-13T09:05')).toEqual(d(2026, 12, 13));
    expect(toIso(d(2026, 12, 13), { hour: 9, minute: 5 })).toBe('2026-12-13T09:05');
  });

  it('reads a Date in local time', () => {
    expect(fromValue(new Date(2026, 11, 13, 23, 30))).toEqual(d(2026, 12, 13));
  });

  it('rejects the empty and the impossible', () => {
    expect(fromValue(null)).toBeNull();
    expect(fromValue(undefined)).toBeNull();
    expect(fromValue('')).toBeNull();
    expect(fromValue('2026-02-30')).toBeNull();
    expect(fromValue('nonsense')).toBeNull();
    expect(fromValue(new Date(NaN))).toBeNull();
  });

  it('accepts seconds and refuses a time out of range', () => {
    expect(fromValue('2026-12-13T09:05:00')).toEqual(d(2026, 12, 13));
    expect(fromValue('2026-12-13T25:99')).toBeNull();
    expect(fromValue('2026-12-13T24:00')).toBeNull();
    expect(fromValue('2026-12-13T09:05:60')).toBeNull();
  });
});

describe('timeFromValue', () => {
  it('reads the time of a string or a Date', () => {
    expect(timeFromValue('2026-12-13T09:05')).toEqual({ hour: 9, minute: 5 });
    expect(timeFromValue('2026-12-13T23:59:30')).toEqual({ hour: 23, minute: 59 });
    expect(timeFromValue(new Date(2026, 11, 13, 7, 45))).toEqual({ hour: 7, minute: 45 });
  });

  it('is undefined for a date alone or nothing', () => {
    expect(timeFromValue('2026-12-13')).toBeUndefined();
    expect(timeFromValue(null)).toBeUndefined();
    expect(timeFromValue('2026-12-13T25:99')).toBeUndefined();
  });
});

describe('compare / isWithin / toDate / today', () => {
  it('compares', () => {
    expect(compare(d(2026, 1, 1), d(2026, 1, 2))).toBe(-1);
    expect(compare(d(2026, 2, 1), d(2026, 1, 31))).toBe(1);
    expect(compare(d(2026, 1, 1), d(2026, 1, 1))).toBe(0);
  });

  it('checks bounds inclusively and tolerates none', () => {
    expect(isWithin(d(2026, 5, 5))).toBe(true);
    expect(isWithin(d(2026, 5, 5), d(2026, 5, 5), d(2026, 5, 5))).toBe(true);
    expect(isWithin(d(2026, 5, 4), d(2026, 5, 5))).toBe(false);
    expect(isWithin(d(2026, 5, 6), undefined, d(2026, 5, 5))).toBe(false);
  });

  it('builds a local Date', () => {
    const date = toDate(d(2026, 12, 13), { hour: 8, minute: 30 });
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 13]);
    expect([date.getHours(), date.getMinutes()]).toEqual([8, 30]);
  });

  it('today is the local calendar date', () => {
    const now = new Date();
    expect(today()).toEqual(d(now.getFullYear(), now.getMonth() + 1, now.getDate()));
  });
});
