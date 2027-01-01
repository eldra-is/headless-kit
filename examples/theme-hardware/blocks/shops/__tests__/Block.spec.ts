// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';

const SHOP = {
  name: 'Harbour </script> shop',
  address: '1 Example Street',
  phone: '555 0100',
  mapLink: '',
  hours: { monday: '8:00-18:00', tuesday: '08:00 - 18:00', saturday: 'By appointment' },
};
const mountShops = (data: Record<string, unknown>, locale = 'en-US') =>
  mount(Block, mountOptions({ entry: { id: 'shops', data } }, { locale }));

describe('the shops', () => {
  it('puts days with the same hours together, and says when a shop is closed', () => {
    const strip = mountShops({ variant: 'strip', items: [SHOP] });
    const days = strip.findAll('dt').map((day) => day.text());
    const hours = strip.findAll('dd').map((time) => time.text());
    expect(days).toEqual(
      ['mon - tue', 'wed - fri', 'sat', 'sun'].map((day) =>
        expect.stringMatching(new RegExp(day, 'i'))
      )
    );
    expect(hours).toEqual(['08:00 - 18:00', 'Closed', 'By appointment', 'Closed']);
  });

  it('tells search engines the hours it can read, in a script that cannot be broken out of', () => {
    const page = mountShops({ variant: 'page', items: [SHOP] });
    const script = page.get('script').element.textContent!;
    expect(script).not.toContain('</script');
    const [store] = JSON.parse(script)['@graph'];
    expect(store.name).toBe(SHOP.name);
    expect(store.openingHoursSpecification).toHaveLength(2);
    expect(store.openingHoursSpecification[0]).toMatchObject({ opens: '08:00', closes: '18:00' });
  });

  it('has no axe violation as a page in Icelandic', async () => {
    const page = mountShops(
      { variant: 'page', items: [SHOP, { ...SHOP, name: 'Second' }] },
      'is-IS'
    );
    expect(await axe(page.element)).toHaveNoViolations();
  });

  it('draws nothing on a site without shops', () => {
    expect(mountShops({ variant: 'strip', items: [] }).text()).toBe('');
  });
});
