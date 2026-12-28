import { describe, expect, it } from 'vitest';
import {
  dateOrder,
  fieldLayout,
  formatText,
  parseText,
  readRun,
  segmentAt,
  separator,
  stepSegment,
  typeKey,
  type FieldKind,
  type TypingState,
} from '../dateText';

const d = (year: number, month: number, day: number) => ({ year, month, day });

describe('dateOrder / separator', () => {
  it('follows the locale', () => {
    expect(dateOrder('is-IS')).toEqual(['day', 'month', 'year']);
    expect(dateOrder('en-US')).toEqual(['month', 'day', 'year']);
  });

  it('gives the locale separator', () => {
    expect(separator('is-IS')).toBe('.');
    expect(separator('en-US')).toBe('/');
  });
});

describe('formatText', () => {
  it('writes the locale order, padded', () => {
    expect(formatText(d(2026, 12, 3), 'is-IS')).toBe('03.12.2026');
    expect(formatText(d(2026, 12, 3), 'en-US')).toBe('12/03/2026');
  });

  it('adds a time', () => {
    expect(formatText(d(2026, 12, 3), 'is-IS', { hour: 9, minute: 5 })).toBe('03.12.2026 09:05');
  });

  it('is empty for no date', () => {
    expect(formatText(null, 'is-IS')).toBe('');
  });
});

describe('parseText', () => {
  it('reads a time after several spaces and answers a long whitespace run at once', () => {
    expect(parseText('13.12.2026   09:05', 'is-IS')).toEqual({
      date: d(2026, 12, 13),
      time: { hour: 9, minute: 5 },
    });
    const started = performance.now();
    expect(parseText(`1${'\t'.repeat(50_000)}1`, 'is-IS')).toBeNull();
    expect(performance.now() - started).toBeLessThan(200);
  });

  it('reads Icelandic order, even on an English browser locale string', () => {
    expect(parseText('13.12.2026', 'is-IS')?.date).toEqual(d(2026, 12, 13));
  });

  it('reads two-digit years as 20xx', () => {
    expect(parseText('13/12/26', 'is-IS')?.date).toEqual(d(2026, 12, 13));
  });

  it('reads English order', () => {
    expect(parseText('12/13/2026', 'en-US')?.date).toEqual(d(2026, 12, 13));
  });

  it('accepts . / - and space, and single digits', () => {
    for (const t of ['13.12.2026', '13/12/2026', '13-12-2026', '13 12 2026', ' 13.12.2026 ']) {
      expect(parseText(t, 'is-IS')?.date).toEqual(d(2026, 12, 13));
    }
    expect(parseText('3.2.2026', 'is-IS')?.date).toEqual(d(2026, 2, 3));
  });

  it('reads a trailing time', () => {
    expect(parseText('13.12.2026 09:05', 'is-IS')).toEqual({
      date: d(2026, 12, 13),
      time: { hour: 9, minute: 5 },
    });
    expect(parseText('13.12.2026 24:00', 'is-IS')).toBeNull();
    expect(parseText('13.12.2026 10:60', 'is-IS')).toBeNull();
  });

  it('rejects invalid days and junk', () => {
    expect(parseText('31.02.2026', 'is-IS')).toBeNull();
    expect(parseText('29.02.2028', 'is-IS')?.date).toEqual(d(2028, 2, 29));
    expect(parseText('13.13.2026', 'is-IS')).toBeNull();
    expect(parseText('', 'is-IS')).toBeNull();
    expect(parseText('13.12', 'is-IS')).toBeNull();
    expect(parseText('abc', 'is-IS')).toBeNull();
    expect(parseText('13.12.2026.1', 'is-IS')).toBeNull();
    expect(parseText('13.12.202', 'is-IS')).toBeNull();
  });
});

describe('parseText: a pasted ISO date', () => {
  it('reads YYYY-MM-DD in any locale', () => {
    for (const locale of ['is-IS', 'en-US', 'en-GB', 'de-DE']) {
      expect(parseText('2026-12-13', locale)).toEqual({ date: d(2026, 12, 13) });
    }
  });

  it('reads a time after T', () => {
    expect(parseText('2026-12-13T09:05', 'en-US')).toEqual({
      date: d(2026, 12, 13),
      time: { hour: 9, minute: 5 },
    });
    expect(parseText(' 2026-12-13T09:05 ', 'is-IS')?.time).toEqual({ hour: 9, minute: 5 });
  });

  it('refuses an impossible ISO date or time', () => {
    expect(parseText('2026-02-30', 'is-IS')).toBeNull();
    expect(parseText('2026-12-13T25:00', 'is-IS')).toBeNull();
  });
});

describe('segmentAt', () => {
  it('finds the segment under the caret', () => {
    expect(segmentAt('13.12.2026', 0, 'is-IS')).toBe('day');
    expect(segmentAt('13.12.2026', 2, 'is-IS')).toBe('day');
    expect(segmentAt('13.12.2026', 4, 'is-IS')).toBe('month');
    expect(segmentAt('13.12.2026', 10, 'is-IS')).toBe('year');
    expect(segmentAt('12/13/2026', 1, 'en-US')).toBe('month');
  });

  it('finds time segments', () => {
    expect(segmentAt('13.12.2026 09:05', 12, 'is-IS')).toBe('hour');
    expect(segmentAt('13.12.2026 09:05', 15, 'is-IS')).toBe('minute');
  });

  it('is null with nothing to land on', () => {
    expect(segmentAt('', 0, 'is-IS')).toBeNull();
  });
});

describe('stepSegment', () => {
  it('wraps the day within its month', () => {
    expect(stepSegment(d(2026, 12, 31), 'day', 1)).toEqual(d(2026, 12, 1));
    expect(stepSegment(d(2026, 12, 1), 'day', -1)).toEqual(d(2026, 12, 31));
    expect(stepSegment(d(2026, 2, 28), 'day', 1)).toEqual(d(2026, 2, 1));
  });

  it('wraps the month and clamps the day', () => {
    expect(stepSegment(d(2026, 12, 15), 'month', 1)).toEqual(d(2026, 1, 15));
    expect(stepSegment(d(2026, 3, 31), 'month', -1)).toEqual(d(2026, 2, 28));
  });

  it('steps the year and clamps 29 Feb', () => {
    expect(stepSegment(d(2028, 2, 29), 'year', 1)).toEqual(d(2029, 2, 28));
  });

  it('leaves the date alone for time segments', () => {
    expect(stepSegment(d(2026, 12, 13), 'hour', 1)).toEqual(d(2026, 12, 13));
  });
});

const LETTERS = { day: 'd', month: 'm', year: 'y', hour: 'h', minute: 'm' };
const layoutOf = (locale: string, kind: FieldKind = 'date') => fieldLayout(locale, kind, LETTERS);

describe('typeKey', () => {
  const typeAll = (keys: string, locale = 'is-IS', kind: FieldKind = 'date') => {
    const layout = layoutOf(locale, kind);
    let state: TypingState = {
      digits: layout.segments.map(() => ''),
      index: 0,
      fresh: true,
      gap: 'none',
    };
    for (const key of keys) state = typeKey(state, key, layout);
    return state;
  };

  it('spends one separator, and the spaces after it, on a move already made', () => {
    for (const keys of ['30.06.2027', '30062027', '30. 06. 2027'])
      expect(typeAll(keys).digits).toEqual(['30', '06', '2027']);
    expect(typeAll('30.06.2027, 10:15', 'is-IS', 'datetime').digits).toEqual([
      '30',
      '06',
      '2027',
      '10',
      '15',
    ]);
  });

  it('pads a short segment and moves on at a separator', () => {
    expect(typeAll('3.6.2027').digits).toEqual(['03', '06', '2027']);
    expect(typeAll('3. 6. 2027').digits).toEqual(['03', '06', '2027']);
  });

  it('stays in an empty segment and in the last one', () => {
    expect(typeAll('.').index).toBe(0);
    expect(typeAll('30.06.20.').index).toBe(2);
  });
});

describe('readRun', () => {
  const before = ['24', '12', '2026'];
  const read = (keys: string, start: number, locale = 'is-IS') =>
    readRun({ start, before, keys }, layoutOf(locale))?.digits ?? null;

  it('reads a whole date typed on a later segment from the first', () => {
    expect(read('30062027', 2)).toEqual(['30', '06', '2027']);
    expect(read('30.06.2027', 2)).toEqual(['30', '06', '2027']);
    expect(read('4.6.2027', 1)).toEqual(['04', '06', '2027']);
    expect(read('06302027', 2, 'en-US')).toEqual(['06', '30', '2027']);
  });

  it('waits for the last key, and leaves what the segments could hold', () => {
    expect(read('3006202', 2)).toBeNull();
    expect(read('2027', 2)).toBeNull();
    expect(read('062027', 1)).toBeNull();
    expect(read('30062027', 0)).toBeNull();
  });

  it('needs the colon to read a whole time on the minutes', () => {
    const time = (keys: string) =>
      readRun({ start: 1, before: ['09', '45'], keys }, layoutOf('is-IS', 'time'))?.digits ?? null;
    expect(time('10:15')).toEqual(['10', '15']);
    expect(time('1530')).toBeNull();
  });
});
