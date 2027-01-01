import { describe, expect, it } from 'vitest';
import { groupedDays, timesOf, weekdayAt, writtenHours } from '../app/utils/openingHours';

describe('opening hours', () => {
  it.each([
    ['08:00 - 18:00', { opens: '08:00', closes: '18:00' }],
    ['8:00-18:00', { opens: '08:00', closes: '18:00' }],
    ['9:30 – 23:59', { opens: '09:30', closes: '23:59' }],
    ['25:00 - 26:00', null],
    ['Closed', null],
    ['', null],
    [undefined, null],
  ])('reads %s', (text, times) => {
    expect(timesOf(text)).toEqual(times);
  });

  it('writes a range one way, and any other text as it is', () => {
    expect(writtenHours('8:00-18:00')).toBe('08:00 - 18:00');
    expect(writtenHours(' By appointment ')).toBe('By appointment');
    expect(writtenHours('  ')).toBeNull();
  });

  it('puts only days that follow each other together', () => {
    const open = '08:00 - 18:00';
    expect(groupedDays({ monday: open, tuesday: open, friday: open })).toEqual([
      { from: 'monday', to: 'tuesday', hours: open },
      { from: 'wednesday', to: 'thursday', hours: null },
      { from: 'friday', to: 'friday', hours: open },
      { from: 'saturday', to: 'sunday', hours: null },
    ]);
  });

  it('takes the weekday where the shop is', () => {
    const lateSunday = new Date('2026-09-20T23:30:00Z');
    expect(weekdayAt(lateSunday, 'Atlantic/Reykjavik')).toBe('sunday');
    expect(weekdayAt(lateSunday, 'Europe/Copenhagen')).toBe('monday');
  });
});
