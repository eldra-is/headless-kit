// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NotFound from '../app/components/NotFound.vue';
import { axe } from './support/axe';
import { mountOptions } from './support/mountBlock';

const replace = vi.fn();

/** The page as a build writes it in one language, opened at `address` or reached on the site. */
async function open(
  active: string,
  { address = '/', hydrating = true, baseURL = '/', eldra = {} as object } = {}
) {
  vi.stubGlobal('useSiteProfile', () => ({ name: 'A shop' }));
  vi.stubGlobal('useRuntimeConfig', () => ({ app: { baseURL }, public: { eldra } }));
  vi.stubGlobal('useRouter', () => ({ replace }));
  vi.stubGlobal('useNuxtApp', () => ({ isHydrating: hydrating }));
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { name: `https://shop.example${address}` } as PerformanceEntry,
  ]);
  const prefix = (tag: string) => (tag === 'en-US' ? '' : `/${tag}`);
  const { global } = mountOptions(
    { entry: { id: '', data: {} } },
    {
      locale: active,
      locales: {
        active,
        defaultLocale: 'en-US',
        supported: ['en-US', 'is-IS'],
        path: (href) => (href.startsWith('/') ? `${prefix(active)}${href}` : href),
        switchPath: (tag) => `${prefix(tag)}/404`,
      },
    }
  );
  const wrapper = mount(
    { components: { NotFound }, template: '<div><NotFound /></div>' },
    { global: global as never, attachTo: document.body }
  );
  await flushPromises();
  return wrapper;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  replace.mockClear();
  document.body.innerHTML = '';
});

describe('the page that is not there', () => {
  it.each(['en-US', 'is-IS'])('has a header, a footer and a way on, in %s', async (locale) => {
    const wrapper = await open(locale);
    expect(wrapper.findAll('header').length).toBeGreaterThan(0);
    expect(wrapper.findAll('footer')).toHaveLength(1);
    expect(wrapper.findAll('h1')).toHaveLength(1);
    expect(wrapper.get('#main a').attributes('href')).toBe(locale === 'en-US' ? '/' : '/is-IS/');
    expect(wrapper.text()).not.toMatch(/notFound\./);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it.each([
    ['offers the account, the saved items and the cart in a shop', {}, 1],
    ['offers none of them on a site that sells nothing', { sellsNothing: true }, 0],
  ])('%s', async (_what, eldra, each) => {
    const wrapper = await open('en-US', { eldra });
    await wrapper.get('header button[aria-haspopup="dialog"]').trigger('click');
    await flushPromises();
    for (const href of ['/account', '/wishlist', '/cart']) {
      expect(document.querySelectorAll(`[href="${href}"]`).length >= 1, href).toBe(each === 1);
    }
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('reads the language past the address the app is served under', async () => {
    await open('en-US', { address: '/shop/is-IS/gone', baseURL: '/shop/' });
    expect(replace).toHaveBeenCalledWith('/is-IS/404');
  });

  it('opens in the language of the address when the host has one file for all', async () => {
    await open('en-US', { address: '/is-IS/gone' });
    expect(replace).toHaveBeenCalledWith('/is-IS/404');
  });

  it.each([
    ['the address is in the same language', 'is-IS', { address: '/is-IS/gone' }],
    ['the address is in the first language', 'en-US', { address: '/gone' }],
    ['a dead link was followed on the site', 'en-US', { address: '/is-IS/', hydrating: false }],
  ])('stays as it is when %s', async (_when, locale, at) => {
    await open(locale, at);
    expect(replace).not.toHaveBeenCalled();
  });
});
