import { describe, expect, it } from 'vitest';
import { formDateMin, formEarliestDate } from '../formDates';

const now = new Date(2027, 0, 5, 23, 30);

describe('the earliest day of a date field', () => {
  it("is a day, or the visitor's own today", () => {
    expect(formEarliestDate({ earliest: '2027-03-01' }, now)).toBe('2027-03-01');
    expect(formEarliestDate({ earliest: 'today' }, now)).toBe('2027-01-05');
    expect(formEarliestDate({ earliest: 'soon' }, now)).toBeUndefined();
    expect(formEarliestDate(undefined, now)).toBeUndefined();
  });

  it('follows the field it may not be before once that is filled in', () => {
    const validation = { earliest: 'today', onOrAfter: 'arrival' };
    expect(formDateMin(validation, { arrival: '' }, now)).toBe('2027-01-05');
    expect(formDateMin(validation, { arrival: '2027-02-01' }, now)).toBe('2027-02-01');
    expect(formDateMin(validation, { arrival: '2026-12-01' }, now)).toBe('2027-01-05');
  });
});
