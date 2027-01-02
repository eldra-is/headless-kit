// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import preview from '../preview.json';

const mountFooter = (data: Record<string, unknown> = {}, supported = ['is-IS', 'en-US']) =>
  mount(
    Block,
    mountOptions(
      { entry: { id: 'footer', data: { ...preview, ...data } } },
      {
        locale: 'is-IS',
        locales: {
          supported,
          active: 'is-IS',
          name: () => 'American English',
          switchPath: (tag) => `/${tag}`,
        },
      }
    )
  );

it('leads to the other language of the site, by its own name', () => {
  const link = mountFooter().get('a[hreflang="en-US"]');
  expect(link.text()).toBe('English');
  expect(link.attributes()).toMatchObject({ href: '/en-US', lang: 'en-US' });
  expect(mountFooter({}, ['is-IS']).find('a[hreflang]').exists()).toBe(false);
});

it('ends on the name of the shop, as a drawing', () => {
  const word = mountFooter({ brandText: 'Fataverslun Guðrúnar' }).get('svg.shop-word');
  expect(word.text()).toBe('FATAVERSLUN GUÐRÚNAR');
  expect(word.attributes('aria-hidden')).toBe('true');
});

it('shows the logo of a shop that has one, and no name beside it', () => {
  const footer = mountFooter({
    brandLogo: { assetId: '00000000-0000-4000-8000-000000000001', url: '/images/hat.webp' },
  });
  expect(footer.find('svg.shop-word').exists()).toBe(false);
  expect(footer.find('img[src*="hat.webp"]').exists()).toBe(true);
});
