// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';

const shop = (hours: unknown[]) => ({ name: 'Akureyri', hours, phone: '+354 555 0143' });
const mountHours = (shops: unknown[], variant = 'full', locale = 'en-US') =>
  mount(Block, mountOptions({ entry: { id: 'hours', data: { variant, shops } } }, { locale }));

describe('the opening hours of a shop', () => {
  const week = [{ time: '10-18' }, { time: '11:00 – 16:00' }, {}];

  it('name the days a merchant left unnamed, and close the one without a time', () => {
    const rows = mountHours([shop(week)]).findAll('dl div');
    expect(rows.map((row) => row.text())).toEqual([
      'Weekdays10 - 18',
      'Saturdays11:00 - 16:00',
      'SundaysClosed',
    ]);
  });
  it('are left out while nobody has written any, instead of a shop that is never open', () => {
    const hours = mountHours([shop([{}, { days: 'Sundays' }, {}])]);
    expect(hours.text()).toContain('Akureyri');
    expect(hours.find('dl').exists()).toBe(false);
    expect(hours.text()).not.toContain('Closed');
  });
  it('in short do not name a closed day', () => {
    const text = mountHours([shop(week)], 'short').text();
    expect(text).toContain('Saturdays 11:00 - 16:00');
    expect(text).not.toContain('Sundays');
  });
  it('has a telephone number to press, and no axe violation', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      const hours = mountHours([shop(week)], 'full', locale);
      expect(hours.get('a').attributes('href')).toBe('tel:+3545550143');
      expect(await axe(hours.element)).toHaveNoViolations();
    }
  });
});
