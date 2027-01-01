// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { defineComponent, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { useNewsDate } from '../../app/composables/useNewsDate';
import { CLOCK_KEY } from '../../app/news/keys';
import { mountOptions } from '../support/mountBlock';

const MORNING = '2027-01-14T11:05:00.000Z';

function dates(locale: string, clock: { now: string; today: string | null }, timeZone?: string) {
  let found!: ReturnType<typeof useNewsDate>;
  const options = mountOptions(
    { entry: { id: '', data: {} } },
    { locale, region: timeZone ? { locale: 'is-IS', timeZone } : null }
  );
  options.global.provide[CLOCK_KEY] = { now: ref(clock.now), today: ref(clock.today) };
  mount(
    defineComponent({
      setup() {
        found = useNewsDate();
        return () => null;
      },
    }),
    options
  );
  return found;
}

describe('dates and times', () => {
  const clock = { now: MORNING, today: MORNING };

  it('writes them in the language of the page', () => {
    const is = dates('is-IS', clock);
    const en = dates('en-US', clock);
    expect(is.day(MORNING)).toBe('14. janúar');
    expect(en.day(MORNING)).toBe('14 January');
    expect(is.dayAndTime('2027-01-14T08:05:00Z')).toBe('14. janúar kl. 8:05');
    expect(en.dayAndTime('2027-01-14T08:05:00Z')).toBe('14 January, 8:05');
    expect(is.weekday(MORNING).label).toBe('Fimmtudagur 14. janúar');
    expect(en.weekday(MORNING).label).toBe('Thursday 14 January');
  });

  it('names the year when it is another one', () => {
    expect(dates('is-IS', clock).day('2026-12-29T12:00:00Z')).toBe('29. desember 2026');
  });

  it('shows the time of a story from today in a browser only', () => {
    expect(dates('is-IS', clock).recent(MORNING)).toBe('11:05');
    expect(dates('is-IS', clock).recent('2027-01-13T11:05:00Z')).toBe('13. janúar');
    expect(dates('is-IS', { now: MORNING, today: null }).recent(MORNING)).toBe('14. janúar');
  });

  it('goes by the clocks of the site and not of the visitor', () => {
    const late = '2027-01-14T23:30:00.000Z';
    expect(dates('is-IS', clock, 'Atlantic/Reykjavik').day(late)).toBe('14. janúar');
    expect(dates('is-IS', clock, 'Europe/Copenhagen').dayAndTime(late)).toBe('15. janúar kl. 0:30');
  });

  it('writes nothing of a date that is none', () => {
    const is = dates('is-IS', clock);
    expect([is.day('x'), is.time('x'), is.dayAndTime('x'), is.weekday('').label]).toEqual([
      '',
      '',
      '',
      '',
    ]);
  });
});
