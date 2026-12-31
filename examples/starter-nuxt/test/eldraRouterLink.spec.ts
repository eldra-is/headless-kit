// @vitest-environment jsdom
//
// `EldraRouterLink` over the router's own link, which `NuxtLink` renders: which link the router calls
// the current page is what this is about, so the stub `mountBlock.ts` registers cannot show it.
import { createRequire } from 'node:module';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import EldraRouterLink from '../app/components/EldraRouterLink.vue';

// Nuxt's own copy: the theme does not depend on vue-router itself.
const require = createRequire(createRequire(import.meta.url).resolve('nuxt/package.json'));
const { createMemoryHistory, createRouter, RouterLink } = require('vue-router');

async function currentOf(to: string): Promise<string | undefined> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:slug(.*)*', component: { template: '<div />' } }],
  });
  await router.push('/en');
  const wrapper = mount(EldraRouterLink, {
    props: { to },
    slots: { default: 'Contact' },
    global: { plugins: [router], stubs: { NuxtLink: RouterLink } },
  });
  return wrapper.get('a').attributes('aria-current');
}

describe('EldraRouterLink', () => {
  it('marks the link to the page the visitor is on', async () => {
    expect(await currentOf('/en')).toBe('page');
    expect(await currentOf('/en/about')).toBeUndefined();
  });

  it('does not mark a link to a section of that page as the page', async () => {
    expect(await currentOf('/en#contact')).toBe('false');
    expect(await currentOf('#contact')).toBe('false');
  });
});
