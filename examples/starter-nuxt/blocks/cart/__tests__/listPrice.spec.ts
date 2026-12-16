// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront, DEMO_CART_LINES } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';
import mock from '../mock.json';

const LINE = DEMO_CART_LINES[1]!;

afterEach(() => {
  document.body.innerHTML = '';
});

async function mountCart(lines = DEMO_CART_LINES) {
  const storefront = createDemoStorefront({ cartLines: lines });
  const options = mountOptions({ entry: { id: 'cart', data: { ...mock, variant: 'page' } } });
  const wrapper = mount(Block, {
    ...options,
    attachTo: document.body,
    global: {
      ...options.global,
      provide: { ...options.global.provide, [STOREFRONT_KEY]: storefront },
      stubs: { ...options.global.stubs, transition: false, 'transition-group': false },
    },
  });
  await flushPromises();
  return wrapper;
}

function row(wrapper: Awaited<ReturnType<typeof mountCart>>, id: string) {
  return wrapper.get(`[data-line-id="${id}"]`);
}

describe('a customer-priced cart line (WS-2107)', () => {
  it('strikes the list price for the whole line through beside its total, with no visible label', async () => {
    const priced = { ...LINE, listPrice: LINE.unitPrice + 8 };
    const wrapper = await mountCart([priced]);
    const line = row(wrapper, priced.id);
    const struck = line.get('s[data-part="listPrice"]');
    expect(struck.text()).toContain(String((priced.unitPrice + 8) * priced.quantity));
    expect(line.get('[data-part="yourPrice"]').classes()).toContain('sr-only');
    expect(line.get('[data-part="belowList"]').classes()).toContain('hidden');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('strikes nothing on a line without a list price', async () => {
    const wrapper = await mountCart([LINE]);
    const line = row(wrapper, LINE.id);
    expect(line.find('s').exists()).toBe(false);
    expect(line.find('[data-part="yourPrice"]').exists()).toBe(false);
  });
});
