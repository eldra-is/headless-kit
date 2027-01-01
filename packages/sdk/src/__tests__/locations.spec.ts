import { describe, expect, it } from 'vitest';
import { openingNow, openingOn, type EldraOpeningHours } from '../index';

const HOURS: EldraOpeningHours = {
  weekly: [
    { day: 'MONDAY', opens: '09:00', closes: '12:00' },
    { day: 'MONDAY', opens: '13:00', closes: '18:00' },
    { day: 'FRIDAY', opens: '18:00', closes: '02:00' },
    { day: 'SUNDAY', opens: '00:00', closes: '24:00' },
  ],
  exceptions: [
    { date: '2027-01-04', closed: true, note: { 'en-US': 'Stocktaking' } },
    { date: '2027-01-11', opens: '10:00', closes: '14:00' },
  ],
};

describe('openingOn', () => {
  it('answers a weekday as often as it opens, and a day not listed as closed', () => {
    expect(openingOn(HOURS, '2027-01-18').opening).toEqual([
      { opens: '09:00', closes: '12:00' },
      { opens: '13:00', closes: '18:00' },
    ]);
    expect(openingOn(HOURS, '2027-01-19')).toEqual({ opening: [] });
    expect(openingOn(undefined, '2027-01-18')).toEqual({ opening: [] });
  });

  it('lets a date have its own hours, or none, with its note', () => {
    expect(openingOn(HOURS, '2027-01-04')).toEqual({
      opening: [],
      note: { 'en-US': 'Stocktaking' },
    });
    expect(openingOn(HOURS, '2027-01-11').opening).toEqual([{ opens: '10:00', closes: '14:00' }]);
  });
});

describe('openingNow', () => {
  const at = (iso: string, timeZone = 'Atlantic/Reykjavik') =>
    openingNow({ openingHours: HOURS, timeZone }, new Date(iso));

  it('reads the clock where the place is', () => {
    expect(at('2027-01-18T11:59:00Z')).toEqual({ open: true, closes: '12:00' });
    expect(at('2027-01-18T12:00:00Z')).toEqual({ open: false });
    expect(at('2027-01-18T12:00:00Z', 'Europe/Copenhagen')).toEqual({
      open: true,
      closes: '18:00',
    });
  });

  it('is still open after midnight of an evening that closes the next day', () => {
    expect(at('2027-01-22T23:30:00Z')).toEqual({ open: true, closes: '02:00' });
    expect(at('2027-01-23T01:59:00Z')).toEqual({ open: true, closes: '02:00' });
    expect(at('2027-01-23T02:00:00Z')).toEqual({ open: false });
    expect(at('2027-01-24T23:59:00Z')).toEqual({ open: true, closes: '24:00' });
    expect(at('2027-01-25T00:00:00Z')).toEqual({ open: false });
  });

  it('says nothing of a place without hours, and reads a time zone it does not know as its own', () => {
    expect(openingNow({ timeZone: 'Atlantic/Reykjavik' })).toBeNull();
    expect(openingNow({ openingHours: { weekly: [] } })).toBeNull();
    expect(at('2027-01-18T12:00:00Z', 'Nowhere/Land')).not.toBeNull();
  });
});
