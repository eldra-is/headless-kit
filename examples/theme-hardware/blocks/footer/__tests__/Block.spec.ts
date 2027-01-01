// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';

const mountFooter = (supported: string[]) =>
  mount(
    Block,
    mountOptions(
      { entry: { id: 'footer', data: mock } },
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
  const link = mountFooter(['is-IS', 'en-US']).get('a[hreflang="en-US"]');
  expect(link.text()).toBe('English');
  expect(link.attributes()).toMatchObject({ href: '/en-US', lang: 'en-US' });
});

it('has no language link on a site with one language', () => {
  expect(mountFooter(['is-IS']).find('a[hreflang]').exists()).toBe(false);
});
