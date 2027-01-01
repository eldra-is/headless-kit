// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EldraHttpError } from '@eldrajs/sdk';
import { useToast } from '@eldrajs/ui';
import { axe } from '../../../test/support/axe';
import Summary from '../parts/Summary.vue';
import { mountOptions } from '../../../test/support/mountBlock';
import {
  createDemoStorefront,
  DEMO_CART_LINES,
  DEMO_GIFT_CARD,
} from '../../../app/storefront/demo';
import { createCheckoutLauncher } from '../../../app/storefront/checkout';
import { toStorefrontFailure } from '../../../app/storefront/feedback';
import { STOREFRONT_KEY, type StorefrontSource } from '../../../app/storefront/types';

/** The Northwind cart the spec's page story shows: $210.00 over three lines. */
const SUBTOTAL = '$210.00';

const trackedWrappers: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of trackedWrappers.splice(0)) wrapper.unmount();
  // `useToast` is a module-level queue in `@eldrajs/ui`; the single app-wide `Toaster` renders it.
  useToast().clear();
});

/** What the app's one `Toaster` would render for this summary's own actions. */
function toasts(): Array<{ title: string; variant: string }> {
  return useToast().toasts.value.map((item) => ({ title: item.title, variant: item.variant }));
}

async function mountSummary(
  props: Partial<{ showDiscount: boolean; showPaymentIcons: boolean; note: string }> = {},
  storefront: StorefrontSource = createDemoStorefront({ cartLines: DEMO_CART_LINES })
): Promise<{ wrapper: VueWrapper; storefront: StorefrontSource }> {
  const base = mountOptions({ entry: { id: 'cart', data: {} } });
  const wrapper = mount(Summary, {
    props: { headingId: 'cart-summary-test', ...props },
    attachTo: document.body,
    global: {
      ...base.global,
      provide: {
        ...base.global.provide,
        [STOREFRONT_KEY]: storefront,
      },
    },
  });
  trackedWrappers.push(wrapper);
  // The store loads its cart on creation (`createCartStore` → `ops.init()`), one microtask out.
  await flushPromises();
  return { wrapper, storefront };
}

/** The `<dd>` beside the `<dt>` whose text starts with `label`. */
function valueFor(wrapper: VueWrapper, label: string): string {
  const terms = wrapper.findAll('dt');
  const index = terms.findIndex((term) => term.text().startsWith(label));
  expect(index, `no totals row labelled "${label}"`).toBeGreaterThanOrEqual(0);
  return wrapper.findAll('dd')[index]!.text();
}

async function applyCode(wrapper: VueWrapper, code: string): Promise<void> {
  await wrapper.get('input[name="discountCode"]').setValue(code);
  await wrapper.get('form').trigger('submit');
  await flushPromises();
}

describe('cart summary', () => {
  it('is an aside labelled by its own heading, with no axe violations', async () => {
    const { wrapper } = await mountSummary({ note: 'Taxes calculated at checkout.' });
    const aside = wrapper.get('aside');
    expect(aside.attributes('aria-labelledby')).toBe('cart-summary-test');
    expect(wrapper.get('#cart-summary-test').text()).toBe('Order summary');
    expect(wrapper.text()).toContain('Taxes calculated at checkout.');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('shows the store totals, with words where shipping has no amount yet', async () => {
    const { wrapper, storefront } = await mountSummary();
    expect(valueFor(wrapper, 'Subtotal')).toContain(SUBTOTAL);
    expect(valueFor(wrapper, 'Shipping')).toBe('Calculated at checkout');
    expect(valueFor(wrapper, 'Estimated total')).toContain(SUBTOTAL);

    storefront.cart.totals.value = { ...storefront.cart.totals.value!, shipping: null };
    await flushPromises();
    expect(valueFor(wrapper, 'Shipping')).toBe('Calculated at checkout');
  });

  it('links Check out to the storefront checkout URL', async () => {
    const { wrapper, storefront } = await mountSummary();
    const checkout = wrapper.get('a[href="/checkout/demo-cart"]');
    expect(checkout.text()).toContain('Check out');
    expect(storefront.cart.checkoutUrl.value).toBe('/checkout/demo-cart');
  });

  it('hands Check out’s click to the storefront and keeps the link for everyone else', async () => {
    const { wrapper, storefront } = await mountSummary();
    const goToCheckout = vi.spyOn(storefront.cart, 'goToCheckout');
    const beginCheckout = vi.spyOn(storefront.cart, 'beginCheckout');

    const checkout = wrapper.get('a[href="/checkout/demo-cart"]');
    await checkout.trigger('click', { button: 0 });

    expect(beginCheckout).toHaveBeenCalledTimes(1);
    expect(goToCheckout).toHaveBeenCalledTimes(1);
    expect(goToCheckout.mock.calls[0]![0]).toBeInstanceOf(MouseEvent);
    expect(checkout.attributes('href')).toBe('/checkout/demo-cart');
  });

  it('sends a signed-in shopper on with a handoff code, holding the link’s own navigation', async () => {
    const demo = createDemoStorefront({ cartLines: DEMO_CART_LINES });
    const assign = vi.fn();
    const code = vi.fn(async () => 'h-abc');
    const storefront: StorefrontSource = {
      ...demo,
      cart: {
        ...demo.cart,
        goToCheckout: createCheckoutLauncher({
          url: () => demo.cart.checkoutUrl.value,
          handoff: { signedIn: () => true, code },
          assign,
        }),
      },
    };
    const { wrapper } = await mountSummary({}, storefront);

    const event = new MouseEvent('click', { button: 0, cancelable: true, bubbles: true });
    wrapper.get('a[href="/checkout/demo-cart"]').element.dispatchEvent(event);
    await flushPromises();

    expect(event.defaultPrevented).toBe(true);
    expect(code).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/checkout/demo-cart#h=h-abc');
  });

  describe('discount code', () => {
    it('applies a code typed in any case and reports it as a polite status with a removable chip', async () => {
      const { wrapper } = await mountSummary();
      await applyCode(wrapper, 'winter15');

      const status = wrapper.get('[role="status"]');
      expect(status.text()).toContain('Applied:');
      expect(status.text()).toContain('WINTER15');
      const remove = status.get('button');
      expect(remove.attributes('aria-label')).toBe('Remove discount code WINTER15');
      // A cart holds several codes, so the field stays for the next one.
      expect(wrapper.find('input[name="discountCode"]').exists()).toBe(true);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('adds a success-coloured discount row naming the code', async () => {
      const { wrapper } = await mountSummary();
      await applyCode(wrapper, 'WINTER15');

      const terms = wrapper.findAll('dt');
      const index = terms.findIndex((term) => term.text() === 'Discount (WINTER15)');
      expect(index).toBeGreaterThanOrEqual(0);
      const value = wrapper.findAll('dd')[index]!;
      // 10 % of $210.00 in the demo backend, rendered by `Price` with the locale's own minus sign.
      expect(value.text()).toContain('21.00');
      expect(value.get('[data-part="current"]').classes()).toContain('text-success');
    });

    it('pays part of the cart with a gift card, and says what is left to pay', async () => {
      const { wrapper, storefront } = await mountSummary();
      await applyCode(wrapper, DEMO_GIFT_CARD.code);
      await applyCode(wrapper, 'WINTER15');

      const name = `Gift card ending in ${DEMO_GIFT_CARD.last4}`;
      expect(valueFor(wrapper, 'Estimated total')).toContain('$189.00');
      expect(valueFor(wrapper, name)).toContain('50.00');
      expect(valueFor(wrapper, 'Left to pay')).toContain('$139.00');
      expect(await axe(wrapper.element)).toHaveNoViolations();

      await wrapper
        .get(`[aria-label="Remove gift card ending in ${DEMO_GIFT_CARD.last4}"]`)
        .trigger('click');
      await flushPromises();
      expect(storefront.cart.totals.value?.codes?.map((code) => code.code)).toEqual(['WINTER15']);
      expect(wrapper.text()).not.toContain('Left to pay');
    });

    it('says why the platform refused a code, naming the code in its way', async () => {
      const { wrapper, storefront } = await mountSummary();
      storefront.cart.applyDiscount = async () => ({
        ok: false,
        reason: 'failed',
        errorId: 'CART_DISCOUNT_NOT_COMBINABLE',
        blockingCode: 'SUMMER10',
      });
      await applyCode(wrapper, 'WINTER15');
      expect(wrapper.get('[role="alert"]').text()).toBe(
        "This code can't be combined with SUMMER10. Remove SUMMER10 first to use it."
      );
    });

    it('offers no second code to a platform that holds one', async () => {
      const storefront = createDemoStorefront({ cartLines: DEMO_CART_LINES });
      const { wrapper } = await mountSummary({}, storefront);
      storefront.cart.totals.value = {
        subtotal: 210,
        discount: { code: 'WINTER15', amount: 21 },
        shipping: null,
        total: 189,
      };
      await flushPromises();
      expect(wrapper.get('[role="status"]').text()).toContain('WINTER15');
      expect(wrapper.find('input[name="discountCode"]').exists()).toBe(false);
    });

    it('takes the code back off the cart from the chip', async () => {
      const { wrapper, storefront } = await mountSummary();
      await applyCode(wrapper, 'WINTER15');
      expect(storefront.cart.totals.value?.discount?.code).toBe('WINTER15');

      await wrapper.get('[role="status"] button').trigger('click');
      await flushPromises();

      expect(storefront.cart.totals.value?.discount ?? null).toBeNull();
      expect(wrapper.find('input[name="discountCode"]').exists()).toBe(true);
    });

    /**
     * Taking an applied code off is a cart mutation, and the chip has no field to annotate: the
     * inline alert is about what was typed. So a refusal here is reported the way every other cart mutation's is. Without it the
     * shopper presses remove and the page is byte-identical to a button wired to nothing.
     */
    it('reports a refused removal in a toast, keeping the chip', async () => {
      const { wrapper, storefront } = await mountSummary();
      await applyCode(wrapper, 'WINTER15');
      storefront.cart.removeDiscount = async () =>
        toStorefrontFailure(
          new EldraHttpError({ status: 409, statusText: 'Conflict' } as Response, {
            code: 'CONFLICT',
            errorId: 'CART_NOT_FOUND',
          })
        );

      await wrapper.get('[role="status"] button').trigger('click');
      await flushPromises();

      expect(toasts()).toEqual([
        { title: 'Your cart is out of date. Reload the page and try again.', variant: 'danger' },
      ]);
      expect(wrapper.get('[role="status"]').text()).toContain('WINTER15');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('marks a refused code invalid and explains it in an alert linked by aria-describedby', async () => {
      const { wrapper } = await mountSummary();
      await applyCode(wrapper, 'WINTER51');

      const input = wrapper.get('input[name="discountCode"]');
      expect(input.attributes('aria-invalid')).toBe('true');
      const errorId = input.attributes('aria-describedby');
      expect(errorId).toBeTruthy();
      const alert = wrapper.get(`#${errorId}`);
      expect(alert.attributes('role')).toBe('alert');
      expect(alert.text()).toBe("WINTER51 isn't a valid code. Check the spelling and try again.");
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('does not blame the shopper\u2019s spelling when the request itself failed', async () => {
      const { wrapper, storefront } = await mountSummary();
      // The cart store answers this for anything that threw on the way to the backend
      // (`app/storefront/cart.ts`), with the underlying message left in `cart.error`.
      storefront.cart.applyDiscount = async () => ({ ok: false, reason: 'failed' });
      await applyCode(wrapper, 'WINTER15');

      const alert = wrapper.get('[role="alert"]');
      expect(alert.text()).toBe(
        "We couldn't reach the store to check that code. Try again in a moment."
      );
      expect(alert.text()).not.toContain('spelling');
      // The code itself was never refused, so the field is not marked invalid.
      const input = wrapper.get('input[name="discountCode"]');
      expect(input.attributes('aria-invalid')).toBeUndefined();
      expect(input.attributes('aria-describedby')).toBe(alert.attributes('id'));
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('says a code cannot be used with the shopper\u2019s own prices, not that it is misspelt', async () => {
      const { wrapper, storefront } = await mountSummary();
      storefront.cart.applyDiscount = async () => ({ ok: false, reason: 'customerPrices' });
      await applyCode(wrapper, 'WINTER15');

      const alert = wrapper.get('[role="alert"]');
      expect(alert.text()).toBe("Discount codes can't be used with your prices.");
      expect(wrapper.get('input[name="discountCode"]').attributes('aria-invalid')).toBeUndefined();
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('says so plainly when the store takes no discount codes at all', async () => {
      const { wrapper, storefront } = await mountSummary();
      storefront.cart.applyDiscount = async () => ({ ok: false, reason: 'unsupported' });
      await applyCode(wrapper, 'WINTER15');

      const alert = wrapper.get('[role="alert"]');
      expect(alert.text()).toBe('Discount codes are not available in this store.');
      expect(wrapper.get('input[name="discountCode"]').attributes('aria-invalid')).toBeUndefined();
    });

    it('clears the alert as soon as the code is edited', async () => {
      const { wrapper } = await mountSummary();
      await applyCode(wrapper, 'WINTER51');
      expect(wrapper.find('[role="alert"]').exists()).toBe(true);

      await wrapper.get('input[name="discountCode"]').setValue('WINTER5');
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      expect(wrapper.get('input[name="discountCode"]').attributes('aria-invalid')).toBeUndefined();
    });

    it('ignores a submit with nothing typed', async () => {
      const { wrapper, storefront } = await mountSummary();
      await wrapper.get('form').trigger('submit');
      await flushPromises();
      expect(storefront.cart.totals.value?.discount ?? null).toBeNull();
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    });

    it('is absent when the field is turned off', async () => {
      const { wrapper } = await mountSummary({ showDiscount: false });
      expect(wrapper.find('input[name="discountCode"]').exists()).toBe(false);
      expect(wrapper.find('form').exists()).toBe(false);
    });
  });

  describe('payment icons', () => {
    it('are one labelled image, not four named marks', async () => {
      const { wrapper } = await mountSummary();
      const image = wrapper.get('[role="img"]');
      expect(image.attributes('aria-label')).toBe(
        'We accept Visa, Mastercard, PayPal and Apple Pay'
      );
      expect(image.findAll('svg')).toHaveLength(4);
    });

    it('are absent when turned off', async () => {
      const { wrapper } = await mountSummary({ showPaymentIcons: false });
      expect(wrapper.find('[role="img"]').exists()).toBe(false);
    });
  });
});
