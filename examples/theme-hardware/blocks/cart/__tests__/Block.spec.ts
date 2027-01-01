// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront, DEMO_CART_LINES } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';

async function mountCart(variant: 'page' | 'drawer', cartLines = DEMO_CART_LINES) {
  const storefront = createDemoStorefront({ cartLines });
  const options = mountOptions({ entry: { id: 'cart', data: { variant } } });
  options.global.provide[STOREFRONT_KEY] = storefront;
  // The list is what the test is about, and the stub would put an element between it and its rows.
  options.global.stubs.TransitionGroup = false;
  const wrapper = mount(Block, { ...options, attachTo: document.body });
  storefront.cart.drawerOpen.value = variant === 'drawer';
  await flushPromises();
  return { wrapper, storefront };
}
const removeButtons = () => [
  ...document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove"]'),
];

describe.each(['page', 'drawer'] as const)('the cart as a %s', (variant) => {
  it('has no axe violation, with products and without', async () => {
    for (const lines of [DEMO_CART_LINES, []]) {
      const { wrapper } = await mountCart(variant, lines);
      expect(await axe(document.body)).toHaveNoViolations();
      wrapper.unmount();
    }
  });

  it('keeps the focus in the list after a removal, and then on what it says when empty', async () => {
    const { storefront } = await mountCart(variant);
    expect(removeButtons()).toHaveLength(DEMO_CART_LINES.length);
    for (let left = DEMO_CART_LINES.length - 1; left >= 0; left -= 1) {
      const wasLast = left === 0;
      removeButtons()[0]!.focus();
      removeButtons()[0]!.click();
      await vi.waitFor(() => expect(removeButtons()).toHaveLength(left));
      const focused = document.activeElement!;
      if (wasLast) expect(focused.tagName).toBe('H2');
      else expect(focused.closest('[data-line-id]')).not.toBeNull();
    }
    expect(storefront.cart.lines.value).toEqual([]);
  });
});
