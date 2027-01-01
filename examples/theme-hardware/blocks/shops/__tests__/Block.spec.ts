// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  it('keeps the heading of the page while no shop is written, and tells search engines nothing', () => {
    const page = mountShops({ variant: 'page', items: [] });
    expect(page.get('h1').text()).toBe('Shops');
    expect(page.find('script').exists()).toBe(false);
    const unwritten = mountShops({ variant: 'page', items: [{ name: 'Harbour' }] });
    expect(unwritten.get('script').text()).not.toContain('openingHours');
  });

  it('draws nothing on a site without shops', () => {
    expect(mountShops({ variant: 'strip', items: [] }).text()).toBe('');
  });

  it.each(['strip', 'page'])('leaves the hours out of a %s when none are written', (variant) => {
    const shops = mountShops({ variant, items: [{ name: 'Harbour', phone: '555 0100' }] });
    expect(shops.text()).toContain('555 0100');
    expect(shops.text()).not.toContain('Closed');
    expect(shops.text()).not.toContain('Opening hours');
  });
});

describe('special days', () => {
  afterEach(() => void vi.useRealTimers());
  const special = [
    { date: '2026-12-24', hours: '10:00-14:00', name: 'Christmas Eve' },
    { date: '2026-09-15', hours: '', name: 'Yesterday' },
    { date: '2026-09-16', hours: '' },
  ];
  async function on(variant: string, specialDays: unknown[]) {
    vi.useFakeTimers({ now: new Date('2026-09-16T12:00:00Z'), toFake: ['Date'] });
    const open = { ...SHOP, hours: { ...SHOP.hours, wednesday: '08:00 - 18:00' } };
    const shops = mountShops({ variant, items: [open], specialDays });
    await flushPromises();
    return shops;
  }

  it.each(['strip', 'page'])('are on a %s from today on, in their order', async (variant) => {
    const shops = await on(variant, special);
    expect(await axe(shops.element)).toHaveNoViolations();
    const days = shops.get('section section');
    expect(days.findAll('dt').map((day) => day.text())).toEqual([
      'September 16',
      'December 24, Christmas Eve',
    ]);
    expect(days.findAll('dd').map((time) => time.text())).toEqual(['Closed', '10:00 - 14:00']);
  });

  it('take the place of the usual hours of today', async () => {
    const bold = (await on('page', special)).get('li dd.font-bold');
    expect(bold.text()).toBe('Closed');
  });

  it('are told to search engines, a closed day as one without a length', async () => {
    const page = await on('page', special);
    const [store] = JSON.parse(page.get('script').element.textContent!)['@graph'];
    expect(store.specialOpeningHoursSpecification).toMatchObject([
      { validFrom: '2026-09-15', opens: '00:00', closes: '00:00' },
      { validFrom: '2026-09-16', opens: '00:00', closes: '00:00' },
      { validFrom: '2026-12-24', opens: '10:00', closes: '14:00' },
    ]);
  });

  it('leave no trace when there are none', async () => {
    const page = await on('page', []);
    expect(page.find('section section').exists()).toBe(false);
    expect(page.get('script').element.textContent).not.toContain('special');
  });
});
