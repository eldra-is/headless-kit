// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront, DEMO_CART_LINES } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import isIS from '../../../i18n/is-IS.json';
import Block from '../Block.vue';
import mock from '../mock.json';

const NOTE = '[data-eldra-cart-added-while-paying]';

afterEach(() => {
  document.body.innerHTML = '';
});

function mountCart(variant: 'page' | 'drawer', added: boolean, lines = DEMO_CART_LINES) {
  const storefront = createDemoStorefront({ cartLines: lines });
  storefront.cart.lines.value = lines;
  storefront.cart.addedWhilePaying.value = added;
  storefront.cart.drawerOpen.value = variant === 'drawer';
  const entry = { id: 'cart', data: { ...mock, variant } };
  const options = mountOptions({ entry });
  mount(Block, {
    ...options,
    props: { entry } as never,
    attachTo: document.body,
    global: {
      ...options.global,
      provide: { ...options.global.provide, [STOREFRONT_KEY]: storefront },
      stubs: { ...options.global.stubs, transition: false, 'transition-group': false },
    },
  });
}

describe('products added while the order was being paid for', () => {
  it.each(['page', 'drawer'] as const)('are said not to be in the order (%s)', async (variant) => {
    mountCart(variant, true);
    expect(document.querySelector(NOTE)?.textContent).toContain(
      'These items were added to your cart while you were paying. They are not part of your order.'
    );
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('are named as one when there is one', () => {
    mountCart('page', true, [{ ...DEMO_CART_LINES[0]!, quantity: 1 }]);
    expect(document.querySelector(NOTE)?.textContent).toContain('This item was added');
  });

  it('are not mentioned in any other cart', () => {
    mountCart('page', false);
    expect(document.querySelector(NOTE)).toBeNull();
  });

  it('have their sentences in Icelandic', () => {
    expect(isIS.cart.addedWhilePayingOne).toMatch(/^Þessi vara/);
    expect(isIS.cart.addedWhilePayingMany).toMatch(/^Þessar vörur/);
  });
});
