// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { computed, defineComponent, h, nextTick, ref, watch } from 'vue';
import { ELDRA_KEY, type EldraLocaleState } from '@eldrajs/theme-vue';
import { EldraHttpError } from '@eldrajs/sdk';
import { Lightbox, useToast, type ToastAction } from '@eldrajs/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { optionDisplayType } from '../../../app/storefront/options';
import { createCartStore, type CartOps, type CartSnapshot } from '../../../app/storefront/cart';
import {
  STOREFRONT_KEY,
  type StorefrontCommerce,
  type StorefrontProduct,
  type StorefrontResult,
  type VolatileKey,
} from '../../../app/storefront/types';
import enUS from '../../../i18n/en-US.json';
import isIS from '../../../i18n/is-IS.json';
import { formatMoney } from '../../../app/storefront/money';
import Block from '../Block.vue';
import mock from '../mock.json';

/** The genuinely minimal fixture: only the fields the block requires. */
const bare = { variant: 'gallery-left' as const };

const VARIANTS = ['gallery-left', 'gallery-right'] as const;

/**
 * A demo storefront whose product is patched on the way out. The Northwind catalogue
 * (`app/storefront/demo.ts`) has no low-stock and no made-to-order
 * product, so the two states that need one are reached by overlaying the fields on the demo product
 * rather than by editing that shared fixture: the block reads exactly the same shape either way.
 */
function storefrontWith(patch: Partial<StorefrontProduct> = {}) {
  const source = createDemoStorefront();
  return {
    ...source,
    catalog: {
      ...source.catalog,
      product: (handle: Parameters<typeof source.catalog.product>[0]) => {
        const result = source.catalog.product(handle);
        return {
          ...result,
          data: computed(() => (result.data.value ? { ...result.data.value, ...patch } : null)),
        };
      },
    },
  };
}

function mountBlock(
  data: Record<string, unknown>,
  options: {
    editing?: boolean;
    attach?: boolean;
    storefront?: ReturnType<typeof storefrontWith>;
    productHandle?: string | null;
    /** The page's content locale — `en-US` unless a spec is about another one's formatting. */
    locale?: string;
    /** What the store sells in; the demo store's US dollars unless a spec says otherwise. */
    commerce?: StorefrontCommerce | null;
    /** The page's locale routing — one unprefixed site unless a spec is about a prefixed one. */
    locales?: Partial<EldraLocaleState>;
  } = {}
) {
  const base = mountOptions(
    { entry: { id: 'e1', data } },
    { locale: options.locale, commerce: options.commerce, locales: options.locales }
  );
  const storefront = options.storefront ?? storefrontWith();
  if (options.productHandle !== undefined) storefront.route.productHandle = options.productHandle;
  const opts = {
    ...base,
    // Focus tracking (`document.activeElement`) only works for a tree attached to the document.
    ...(options.attach === false ? {} : { attachTo: document.body }),
    global: {
      ...base.global,
      provide: {
        ...base.global.provide,
        [STOREFRONT_KEY]: storefront,
      },
    },
  };
  if (options.editing) {
    const context = opts.global.provide[ELDRA_KEY] as {
      preview: { active: boolean; mode: string };
    };
    context.preview.active = true;
    context.preview.mode = 'edit';
  }
  return mount(Block, opts);
}

async function mountReady(
  data: Record<string, unknown>,
  options: Parameters<typeof mountBlock>[1] = {}
) {
  const wrapper = mountBlock(data, options);
  await flushPromises();
  await nextTick();
  return wrapper;
}

type Wrapper = Awaited<ReturnType<typeof mountReady>>;

/** The mosaic's own tiles. Scoped by their name so the `Lightbox`'s own thumbnails ("Go to image
 *  n") are never counted once the viewer is open. */
function tiles(wrapper: Wrapper) {
  return wrapper.findAll('button[aria-label^="Open image"]');
}
function lightbox(wrapper: Wrapper) {
  return wrapper.get('dialog[aria-label="Merino crew sweater, images"]');
}
function statusLine(wrapper: Wrapper) {
  return wrapper.get('[role="status"][aria-live="polite"]');
}
function addToCart(wrapper: Wrapper) {
  return wrapper.get('button[type="submit"]:not([hidden])');
}
/**
 * One option as a storefront would hand it over: the merchant's facts, with `type` **derived** by the
 * same function both storefront sources use. Writing `type` by hand here would make every render
 * assertion below blind to a regression in that derivation — which is exactly the defect that let a
 * `color` option with no colours reach the swatch picker.
 */
function option(
  fixture: Omit<StorefrontProduct['options'][number], 'type'>
): StorefrontProduct['options'][number] {
  return { ...fixture, type: optionDisplayType(fixture.kind, fixture.values) };
}

function optionByLabel(wrapper: Wrapper, label: string) {
  return wrapper
    .findAll('label')
    .find((candidate) => candidate.text().startsWith(label))!
    .get<HTMLInputElement>('input[type="radio"]');
}

afterEach(() => {
  delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
  // `useToast` is a module-level queue in `@eldrajs/ui`; a toast left in it would leak into the
  // next test.
  useToast().clear();
  // So would a saved wishlist: it is `localStorage`, which jsdom keeps for the whole file, and the
  // store hydrates from it on mount (`app/composables/useWishlist.ts`).
  localStorage.clear();
});

/** A gateway refusal as `@eldrajs/sdk` throws it, problem body and all. */
function refusal(body: unknown): EldraHttpError {
  return new EldraHttpError({ status: 409, statusText: 'Conflict' } as Response, body);
}

function emptyCart(): CartSnapshot {
  return {
    lines: [],
    totals: { subtotal: 0, discount: null, shipping: null, tax: null, total: 0 },
  };
}

/**
 * The demo storefront with a cart whose `add` refuses — the one thing the in-memory demo ops cannot
 * do, and the state the whole buy box has to behave in: the gateway answered, it said no, and the
 * page looks exactly as it did a moment ago unless the block says otherwise.
 */
function storefrontWithRefusingCart(thrown: unknown, patch: Partial<StorefrontProduct> = {}) {
  const source = storefrontWith(patch);
  const ops: CartOps = {
    init: async () => emptyCart(),
    add: async () => {
      throw thrown;
    },
    setQuantity: async () => emptyCart(),
    remove: async () => emptyCart(),
    applyDiscount: async () => ({ ack: { ok: false, reason: 'invalid' as const } }),
    removeDiscount: async () => emptyCart(),
    checkoutUrl: ref<string | null>(null),
  };
  return { ...source, cart: createCartStore(ops) };
}

/**
 * The demo storefront with a cart whose `add` stays in flight until the test releases it — the one
 * state `cart.pending` is actually `true` in once the page is up.
 */
function storefrontWithHangingAdd(patch: Partial<StorefrontProduct> = {}): {
  storefront: ReturnType<typeof storefrontWith>;
  release: () => void;
} {
  const source = storefrontWith(patch);
  let release = (): void => {};
  const ops: CartOps = {
    init: async () => emptyCart(),
    add: () =>
      new Promise<CartSnapshot>((resolve) => {
        release = () => resolve(emptyCart());
      }),
    setQuantity: async () => emptyCart(),
    remove: async () => emptyCart(),
    applyDiscount: async () => ({ ack: { ok: false, reason: 'invalid' as const } }),
    removeDiscount: async () => emptyCart(),
    checkoutUrl: ref<string | null>(null),
  };
  return { storefront: { ...source, cart: createCartStore(ops) }, release: () => release() };
}

/** What the single app-wide `Toaster` would render: the live queue, newest last. */
function toasts(): Array<{ title: string; variant: string }> {
  return useToast().toasts.value.map((item) => ({ title: item.title, variant: item.variant }));
}

/** The one queued toast's action, as the `Toaster` would render it — a link or a button. */
function toastAction(): ToastAction | undefined {
  return useToast().toasts.value[0]?.action;
}

describe('add to cart feedback', () => {
  /**
   * **The other half of the hydration gate.** `cart.pending` is shopper state, so the buy box reads
   * it behind `cartBusy` — `mounted && cart.pending` — and the gate is what keeps it out of the
   * first client render (`test/prerenderRefresh.browser.spec.ts` is the guard for that half). The
   * gate must not cost the state itself: once the page is up, a slow add has to show as busy, which
   * is exactly what "Add to cart does nothing" was about.
   *
   * Nothing pinned that direction, so `cartBusy` could be reduced to `false` — dropping the
   * `&& cart.pending` half, or the whole computed — with the entire suite still green. This is what
   * fails then: a mounted wrapper is already past `onMounted`, so `cartBusy` is `cart.pending`, and
   * `Button`'s own `loading` treatment (`[data-part="spinner"]` plus `aria-busy`) is what a shopper
   * sees while the request is out.
   */
  it('marks the Add to cart button busy while the add is in flight, and clears it after', async () => {
    const { storefront, release } = storefrontWithHangingAdd();
    const wrapper = await mountReady(mock, { storefront });

    // Nothing in flight: no spinner, not busy.
    expect(addToCart(wrapper).find('[data-part="spinner"]').exists()).toBe(false);
    expect(addToCart(wrapper).attributes('aria-busy')).toBeUndefined();

    await wrapper.get('form').trigger('submit');
    // The form validates before it submits, so the add starts a tick later.
    await flushPromises();

    expect(addToCart(wrapper).find('[data-part="spinner"]').exists()).toBe(true);
    expect(addToCart(wrapper).attributes('aria-busy')).toBe('true');

    release();
    await flushPromises();
    await nextTick();

    expect(addToCart(wrapper).find('[data-part="spinner"]').exists()).toBe(false);
    expect(addToCart(wrapper).attributes('aria-busy')).toBeUndefined();
    wrapper.unmount();
  });

  /**
   * The defect this guards: the block awaited `cart.add`, the button's `:loading` flipped back, and
   * a 409 `CART_INSUFFICIENT_STOCK` reached nothing a shopper could see — "Add to cart does
   * nothing". The copy is the specific one, because the refusal named its cause.
   */
  it('says the item is out of stock when the gateway refuses the add for stock', async () => {
    const storefront = storefrontWithRefusingCart(
      refusal({
        code: 'CONFLICT',
        errorId: 'CART_INSUFFICIENT_STOCK',
        detail: 'insufficient stock',
      })
    );
    const wrapper = await mountReady(mock, { storefront });
    expect(statusLine(wrapper).text()).toContain('In stock, ready to ship');

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await nextTick();

    expect(toasts()).toEqual([{ title: 'This item is out of stock.', variant: 'danger' }]);
    // …and the page stops offering a button that cannot work: the spec's own sold-out state.
    expect(statusLine(wrapper).text()).toContain('Sold out in Oat / XS');
    expect(addToCart(wrapper).text()).toContain('Notify me');
    expect(wrapper.find('[role="spinbutton"]').exists()).toBe(false);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('says something generic for a refusal it has no words for, and leaves the stock line alone', async () => {
    const storefront = storefrontWithRefusingCart(refusal({ code: 'INTERNAL' }));
    const wrapper = await mountReady(mock, { storefront });

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await nextTick();

    expect(toasts()).toEqual([
      { title: 'Something went wrong. Please try again.', variant: 'danger' },
    ]);
    // Nothing was learned about stock, so nothing about stock changes.
    expect(statusLine(wrapper).text()).toContain('In stock, ready to ship');
    expect(addToCart(wrapper).text()).toContain('Add to cart · $96.00');
  });

  it('adds what the buy form holds: the chosen variant and the quantity on the stepper', async () => {
    const storefront = storefrontWith({ inventory: 5 });
    const add = vi.spyOn(storefront.cart, 'add');
    const wrapper = await mountReady({ ...mock, lowStockThreshold: 'off' }, { storefront });
    await wrapper.get('[data-part="increase"]').trigger('click');
    await wrapper.get('[data-part="increase"]').trigger('click');
    expect(wrapper.get('[role="spinbutton"]').attributes('aria-valuenow')).toBe('3');

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(add).toHaveBeenCalledOnce();
    expect(add.mock.calls[0]![0]).toMatchObject({ quantity: 3 });
  });

  it('reports a request that never reached the gateway the same generic way', async () => {
    const storefront = storefrontWithRefusingCart(new TypeError('Failed to fetch'));
    const wrapper = await mountReady(mock, { storefront });

    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(toasts()).toEqual([
      { title: 'Something went wrong. Please try again.', variant: 'danger' },
    ]);
  });

  it('presses the refused button twice without stacking two toasts', async () => {
    const storefront = storefrontWithRefusingCart(refusal({ code: 'INTERNAL' }));
    const wrapper = await mountReady(mock, { storefront });

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(toasts()).toHaveLength(1);
  });

  it('lets the stock line recover when a fresher product read disagrees', async () => {
    const storefront = storefrontWithRefusingCart(
      refusal({ code: 'CONFLICT', errorId: 'CART_INSUFFICIENT_STOCK' })
    );
    const wrapper = await mountReady(mock, { storefront });
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await nextTick();
    expect(addToCart(wrapper).text()).toContain('Notify me');

    // Another variant chosen is not the variant the backend refused.
    await optionByLabel(wrapper, 'L').setValue();
    await nextTick();
    expect(addToCart(wrapper).text()).toContain('Add to cart · $96.00');
    expect(statusLine(wrapper).text()).toContain('In stock, ready to ship');
  });

  /**
   * Success is confirmed by a toast and **not** by opening the drawer — the design spec's own rule for
   * the Drawer primitive ("a Toast (not the drawer) to confirm 'Added to cart' unless the shopper
   * asked to see the cart"): a modal over the page takes the focus and the scroll position of someone
   * who pressed one button while reading a product.
   */
  it('confirms a successful add with a toast, leaving the drawer closed', async () => {
    const storefront = storefrontWith();
    storefront.cart.drawerAvailable.value = true;
    const wrapper = await mountReady(mock, { storefront });

    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(storefront.cart.lines.value).toHaveLength(1);
    expect(toasts()).toEqual([{ title: 'Added to cart', variant: 'success' }]);
    expect(storefront.cart.drawerOpen.value).toBe(false);
  });

  it('offers the cart from the toast, opening the hosted drawer when one is live', async () => {
    const storefront = storefrontWith();
    storefront.cart.drawerAvailable.value = true;
    const wrapper = await mountReady(mock, { storefront });

    await wrapper.get('form').trigger('submit');
    await flushPromises();

    // The shopper asking to see the cart is the spec's own exception — and the only thing that opens
    // the drawer here.
    const action = toastAction();
    expect(action?.label).toBe('View cart');
    expect(action).not.toHaveProperty('href');
    (action as { onActivate: () => void }).onActivate();
    expect(storefront.cart.drawerOpen.value).toBe(true);
  });

  it('offers /cart from the toast when no drawer is mounted', async () => {
    const storefront = storefrontWith();
    const wrapper = await mountReady(mock, { storefront });

    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(toasts()).toEqual([{ title: 'Added to cart', variant: 'success' }]);
    // The same destination the header's bag has without a live drawer.
    expect(toastAction()).toEqual({ label: 'View cart', href: '/cart' });
    expect(storefront.cart.drawerOpen.value).toBe(false);
  });
});

describe('product-detail block', () => {
  it('renders the demo product from mock.json with no axe violations', async () => {
    const wrapper = await mountReady(mock);
    expect(wrapper.text()).toContain('Merino crew sweater');
    expect(wrapper.text()).toContain('$96.00');
    expect(wrapper.text()).toContain('Knitwear');
    expect(wrapper.text()).toContain('Free delivery on orders over $80');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('renders the bare fixture — no perks, no tabs, no size guide — axe-clean', async () => {
    const wrapper = await mountReady(bare);
    expect(wrapper.text()).toContain('Merino crew sweater');
    expect(wrapper.find('details').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Size guide');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it.each(VARIANTS)('renders the %s variant with no axe violations', async (variant) => {
    const wrapper = await mountReady({ ...mock, variant });
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('mirrors gallery-right visually while keeping gallery-then-info reading order', async () => {
    for (const variant of VARIANTS) {
      const wrapper = await mountReady({ ...mock, variant });
      const gallery = wrapper.get('[role="group"][aria-label="Product images"]');
      const info = wrapper.get('[role="group"][aria-label="Product information"]');
      // DOM order never changes …
      expect(
        gallery.element.compareDocumentPosition(info.element) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      // … only which column each one is painted in.
      // The two columns start at 60rem (the design's own edge), so that is where they mirror.
      expect(gallery.classes()).toContain(
        variant === 'gallery-right' ? '@min-[60rem]:order-2' : '@min-[60rem]:order-1'
      );
      expect(info.classes()).toContain(
        variant === 'gallery-right' ? '@min-[60rem]:order-1' : '@min-[60rem]:order-2'
      );
    }
  });

  it('has exactly one h1, the product title, and it labels the section', async () => {
    const wrapper = await mountReady(mock);
    const headings = wrapper.findAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0]!.text()).toBe('Merino crew sweater');
    const section = wrapper.get('section');
    expect(section.attributes('aria-labelledby')).toBe(headings[0]!.attributes('id'));
  });

  it('computes the saving badge from the two prices', async () => {
    const wrapper = await mountReady(mock);
    // The demo product is $96.00, was $128.00.
    expect(wrapper.text()).toContain('Save $32.00');
    expect(wrapper.text()).toContain('$128.00');
  });

  it('renders a whole-unit price as itself, not as a hundredth of it', async () => {
    // The catalog sends money in major units (`app/storefront/types.ts`), so a $28.00 product
    // arrives as `28` — dividing it again rendered "$0.28" on a live store.
    const wrapper = await mountReady(mock, {
      storefront: storefrontWith({ price: { amount: 28, compareAt: null } }),
    });
    expect(wrapper.text()).toContain('$28.00');
    expect(wrapper.text()).not.toContain('$0.28');
    // The same amount inside the button's own label, which formats it rather than rendering
    // `<Price>`: the two must agree.
    expect(addToCart(wrapper).text()).toContain('Add to cart · $28.00');
  });

  /**
   * The store's currency is the platform's, and the page's number formatting is the content
   * locale's — two separate decisions, which this is the one spec that exercises together. An
   * Icelandic page of a store selling in krónur reads "2.800 kr.", never "$2,800.00" and never a
   * bare "2.800": the amount inside the button's label and the `<Price>` above it both come from
   * the same provide (`CURRENCY_KEY`), so they cannot disagree.
   */
  it('formats money in the store’s currency and the page’s locale', async () => {
    const wrapper = await mountReady(mock, {
      locale: 'is-IS',
      commerce: { currency: 'ISK', taxInclusivePricing: true, defaultTaxRate: 0.24 },
      storefront: storefrontWith({ price: { amount: 2800, compareAt: null } }),
    });

    const price = formatMoney(2800, 'ISK', 'is-IS');
    expect(price).toMatch(/^2\.800\s?kr\.$/u);
    // The label the shopper reads on the button, interpolated from the Icelandic message set.
    expect(addToCart(wrapper).text()).toContain(isIS.product.addToCart.replace('{price}', price));
    expect(addToCart(wrapper).text()).not.toContain('$');
    // And every `<Price>` the block renders — the one above the button and the quick-add bar's —
    // reads the same amount, because both take the currency from the same provide. (Asserted on
    // the price parts, not the block's whole text: the authored copy in `mock.json` mentions a
    // free-delivery threshold in dollars, which is content, not a formatted price.)
    const rendered = wrapper.findAll('[data-part="current"]').map((part) => part.text());
    expect(rendered.length).toBeGreaterThan(0);
    for (const amount of rendered) {
      expect(amount).toBe(price);
      // A zero-decimal currency grows no invented decimals, whichever side formatted it.
      expect(amount).not.toContain(',00');
    }
  });

  /**
   * The same store on an **English** page: the button's label and the `<Price>` above it both write `ISK 2,800`.
   */
  it('writes the store currency’s wide sign on a page in another locale', async () => {
    const wrapper = await mountReady(mock, {
      locale: 'en-US',
      commerce: { currency: 'ISK', taxInclusivePricing: true, defaultTaxRate: 0.24 },
      storefront: storefrontWith({ price: { amount: 2800, compareAt: null } }),
    });

    expect(formatMoney(2800, 'ISK', 'en-US')).toBe('ISK\u00a02,800');
    expect(addToCart(wrapper).text()).toContain(
      enUS.product.addToCart.replace('{price}', 'ISK\u00a02,800')
    );
    const rendered = wrapper.findAll('[data-part="current"]').map((part) => part.text());
    expect(rendered.length).toBeGreaterThan(0);
    for (const amount of rendered) {
      expect(amount).toBe('ISK\u00a02,800');
    }
    // Not the narrow sign, in either half.
    expect(wrapper.text()).not.toContain('kr\u00a02,800');
  });

  /**
   * And the other end of it: a store that has not configured commerce publishes no currency, and
   * the page must then show its prices as numbers. A guessed symbol is a *wrong* price — `$4.800`
   * in front of an amount in krónur — where a bare `4.800` is merely an incomplete one, so the
   * theme provides no currency rather than letting one be assumed, and `@eldrajs/ui` guesses none
   * of its own. Both halves of the block's money obey it: the `<Price>` and the button's own
   * formatted label.
   */
  it('renders prices as plain numbers when the store publishes no currency', async () => {
    const wrapper = await mountReady(mock, {
      commerce: null,
      storefront: storefrontWith({ price: { amount: 96, compareAt: null } }),
    });

    for (const part of wrapper.findAll('[data-part="current"]')) {
      expect(part.text()).toBe('96');
    }
    expect(addToCart(wrapper).text()).toContain('Add to cart · 96');
    expect(addToCart(wrapper).text()).not.toContain('$');
  });

  it('hides the rating below three reviews and when the field is off', async () => {
    const withRating = await mountReady(mock);
    expect(withRating.get('a[href="#reviews"]').exists()).toBe(true);

    const fieldOff = await mountReady({ ...mock, showRating: false });
    expect(fieldOff.find('a[href="#reviews"]').exists()).toBe(false);

    const tooFew = await mountReady(mock, {
      storefront: storefrontWith({ rating: { value: 4.5, count: 2 } }),
    });
    expect(tooFew.find('a[href="#reviews"]').exists()).toBe(false);
  });

  /**
   * **`showCategory` is one label, not a trail.** The trail — Home down to the category — belongs to
   * `breadcrumbs`, which is also on by default, and drawing the whole trail here as well put the
   * same levels on the page twice inside two `<nav>`s both named "Breadcrumb". A product two levels
   * deep in the demo's tree (`speckled-latte-mug`: Home › Ceramics) is what tells the two apart:
   * only the leaf is drawn, and there is no breadcrumb landmark in this block at all.
   */
  it('names the product’s own category once, as a label and not a trail', async () => {
    const wrapper = await mountReady(
      { ...mock, productHandle: 'speckled-latte-mug' },
      { productHandle: 'speckled-latte-mug' }
    );
    const categoryLinks = wrapper
      .findAll('a')
      .filter((link) => link.attributes('href')?.startsWith('/categories/') === true);
    // The leaf's own **canonical** path, which is the only path its page answers: the ancestors are
    // in it, and it is still one link rather than a trail.
    expect(categoryLinks.map((link) => link.attributes('href'))).toEqual([
      '/categories/home/ceramics',
    ]);
    expect(categoryLinks[0]!.text()).toBe('Ceramics');
    expect(wrapper.find('nav[aria-label="Breadcrumb"]').exists()).toBe(false);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('drops the category label when showCategory is off', async () => {
    const wrapper = await mountReady(
      { ...mock, productHandle: 'speckled-latte-mug', showCategory: false },
      { productHandle: 'speckled-latte-mug' }
    );
    expect(wrapper.html()).not.toContain('/products?category=');
    expect(wrapper.find('nav[aria-label="Breadcrumb"]').exists()).toBe(false);
  });

  /**
   * The gallery is a mosaic now: every image on the page at once, each one a button that opens the
   * viewer at itself. The thumbnail strip, its "current" marker, the index pill and the single zoom
   * button went with the single stage they served.
   */
  describe('gallery', () => {
    it('draws every image as a tile named by position and alt text, the first one wide', async () => {
      const wrapper = await mountReady(mock);
      const buttons = tiles(wrapper);
      expect(buttons).toHaveLength(3);
      const alts = [
        'Merino crew sweater',
        'Merino crew sweater, alternate view',
        'Merino crew sweater, in use',
      ];
      buttons.forEach((button, index) => {
        expect(button.attributes('aria-label')).toBe(
          `Open image ${index + 1} of ${buttons.length}: ${alts[index]}`
        );
        expect(button.attributes('aria-haspopup')).toBe('dialog');
        // The photo inside is decorative: the button already says what it shows.
        expect(button.get('img').attributes('alt')).toBe('');
      });
    });

    it('fills each tile with its photo: 5:4 for the wide one, 4:5 for the halves', async () => {
      const wrapper = await mountReady(mock);
      const [wide, half] = tiles(wrapper);
      expect(wide!.classes()).toContain('aspect-[5/4]');
      expect(half!.classes()).toContain('aspect-[4/5]');
      // The tile owns the ratio and the picture is stretched over it — never a picture at its own
      // intrinsic ratio inside a box of another one (the 3:2 photo in a 5:4 tile, with a band of
      // empty surface under it).
      for (const tile of [wide!, half!]) {
        const root = tile.element.firstElementChild!;
        expect(root.className).toMatch(/\babsolute\b/);
        expect(root.className).toMatch(/\binset-0\b/);
      }
    });

    it('lays two images side by side, and leads with a wide one from three', async () => {
      const spans = async (count: number) => {
        const images = Array.from({ length: count }, (_, index) => ({
          src: `/images/tile-${index}.webp`,
          alt: `Tile ${index + 1}`,
          width: 1200,
          height: 1500,
        }));
        const wrapper = mountBlock(mock, { storefront: storefrontWith({ images }) });
        await flushPromises();
        await nextTick();
        return tiles(wrapper).map((tile) => tile.element.parentElement!.className);
      };
      expect(await spans(1)).toEqual([expect.stringContaining('col-span-2')]);
      expect((await spans(2)).every((span) => span.includes('col-span-1'))).toBe(true);
      const three = await spans(3);
      expect(three.map((span) => span.includes('col-span-2'))).toEqual([true, false, false]);
      // An odd one out at the end spans the row, so the mosaic closes square.
      const four = await spans(4);
      expect(four.map((span) => span.includes('col-span-2'))).toEqual([true, false, false, true]);
    });

    it('opens the viewer at the tile pressed, with zoom, arrows between images, and Esc returns focus', async () => {
      const wrapper = await mountReady(mock);
      const second = tiles(wrapper)[1]!;
      second.element.focus();
      await second.trigger('click');
      await nextTick();

      const dialog = lightbox(wrapper);
      expect(dialog.attributes('open')).toBe('');
      expect(await axe(wrapper.element)).toHaveNoViolations();

      const count = tiles(wrapper).length;
      expect(dialog.text()).toContain(`2 / ${count}`);
      // `zoom` is on, so a photo larger than it is shown can be enlarged and panned.
      expect(wrapper.findComponent(Lightbox).props('zoom')).toBe(true);
      await dialog.trigger('keydown', { key: 'ArrowLeft' });
      expect(dialog.text()).toContain(`1 / ${count}`);
      await dialog.trigger('keydown', { key: 'ArrowRight' });
      expect(dialog.text()).toContain(`2 / ${count}`);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await new Promise((resolve) => setTimeout(resolve));
      await nextTick();
      expect(lightbox(wrapper).attributes('open')).toBeUndefined();
      expect(document.activeElement).toBe(second.element);
    });
  });

  describe('variant pickers', () => {
    it('gives each block instance its own radio groups, so two on a page never collide', async () => {
      // Two separate `mount()` calls each get their own Vue app, so `useId()` — scoped per app —
      // would trivially "differ" for the wrong reason (both would actually start again at `v-1`).
      // Mounting both blocks as siblings under one app is what proves real-page uniqueness: one
      // `useId()` sequence, shared, the way a real page's single app renders every block.
      const storefront = storefrontWith();
      const Host = defineComponent({
        render: () =>
          h('div', [
            h(Block, { entry: { id: 'e1', data: mock } }),
            h(Block, { entry: { id: 'e2', data: mock } }),
          ]),
      });
      const base = mountOptions({ entry: { id: 'e1', data: mock } });
      const wrapper = mount(Host, {
        ...base,
        attachTo: document.body,
        global: {
          ...base.global,
          provide: {
            ...base.global.provide,
            [STOREFRONT_KEY]: storefront,
          },
        },
      });
      await flushPromises();
      await nextTick();

      // Scoped by component instance, not `<form>`: the block also renders a second, unrelated
      // `FormLayout`-backed form for its back-in-stock notice, so counting `<form>` elements would
      // count that too.
      const blocks = wrapper.findAllComponents(Block);
      expect(blocks).toHaveLength(2);
      const firstColour = blocks[0]!.get<HTMLInputElement>('input[type="radio"]');
      const secondColour = blocks[1]!.get<HTMLInputElement>('input[type="radio"]');
      expect(firstColour.element.checked).toBe(true);
      expect(secondColour.element.checked).toBe(true);
      // A unique native `name` (via `useUiId()`) is what isolates the groups — `legend` is what
      // keeps the visible/accessible text reading "Colour", never the id.
      expect(firstColour.element.name).not.toBe(secondColour.element.name);
      expect(firstColour.element.name).not.toBe('');
      expect(blocks[0]!.get('legend').text()).toContain('Colour');

      // Choosing in the second block leaves the first block's selection checked.
      const secondBlockRadios = blocks[1]!.findAll<HTMLInputElement>('input[type="radio"]');
      await secondBlockRadios[1]!.setValue();
      expect(secondBlockRadios[1]!.element.checked).toBe(true);
      expect(firstColour.element.checked).toBe(true);
    });

    it('keeps sold-out options selectable, named ", sold out", and never pre-selected', async () => {
      const wrapper = await mountReady(mock);
      const moss = optionByLabel(wrapper, 'Moss');
      const xl = optionByLabel(wrapper, 'XL');
      for (const option of [moss, xl]) {
        expect(option.attributes('disabled')).toBeUndefined();
        expect(option.element.checked).toBe(false);
      }
      expect(
        wrapper
          .findAll('label')
          .find((label) => label.text().startsWith('Moss'))!
          .text()
      ).toContain(', sold out');
      // The default selection is the first *available* value of each option.
      expect(optionByLabel(wrapper, 'Oat').element.checked).toBe(true);
      expect(optionByLabel(wrapper, 'XS').element.checked).toBe(true);
    });

    it('announces the new stock state politely on change without moving focus', async () => {
      const wrapper = await mountReady(mock);
      const status = statusLine(wrapper);
      expect(status.text()).toContain('In stock, ready to ship');

      const wishlist = wrapper.get('button[aria-pressed]');
      wishlist.element.focus();
      await optionByLabel(wrapper, 'XL').setValue();
      await nextTick();

      expect(statusLine(wrapper).text()).toContain('Sold out in Oat / XL');
      expect(document.activeElement).toBe(wishlist.element);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('says nothing about restocking until the shop does', async () => {
      const pickSoldOut = async () => {
        const wrapper = await mountReady(mock);
        await optionByLabel(wrapper, 'XL').setValue();
        await nextTick();
        return statusLine(wrapper).text();
      };
      expect(await pickSoldOut()).toBe('Sold out in Oat / XL');

      enUS.product.restockNoteOnly = 'Back in March.';
      try {
        expect(await pickSoldOut()).toContain('Back in March.');
      } finally {
        enUS.product.restockNoteOnly = '';
      }
    });

    it('shows the size guide link beside the size pills only when both fields are set', async () => {
      const wrapper = await mountReady({ ...mock, sizeGuideHref: '/pages/size-guide' });
      expect(wrapper.get('a[href="/pages/size-guide"]').text()).toBe('Size guide');

      // `sizeGuideHref` ships empty in the seed (no dead demo link) — `mock` on its own already
      // exercises that default.
      const noHref = await mountReady(mock);
      expect(noHref.find('a[href="/pages/size-guide"]').exists()).toBe(false);
    });

    /**
     * **The merchant's "Display as" choice is what picks the control.** The storefront maps the
     * option's own `kind` to `type` (`app/storefront/options.ts`) and the picker draws from that, so
     * these three cases are the whole rule a theme has to honour: `color` is circles, `none` and
     * `custom` are pills, and the option's *name* is never consulted — the guess that used to be the
     * only way to get colour circles out of this block.
     *
     * The row carries the kind (and a `custom` option's name) as data attributes, which is the hook a
     * customer's own fork branches on instead of matching a translated label.
     */
    it('draws the colour option as swatches and the size option as pills', async () => {
      const wrapper = await mountReady(mock);
      const rows = wrapper.findAll('[data-option-kind]');

      expect(rows.map((row) => row.attributes('data-option-kind'))).toEqual(['color', 'none']);
      // The colour disc is the swatch part, and its one per-item colour is an inline style from the
      // store's own data.
      const swatches = rows[0]!.findAll('[data-part="swatch"]');
      expect(swatches).toHaveLength(4);
      expect(swatches[0]!.attributes('style')).toContain('rgb(216, 203, 176)');
      // Its accessible name is the colour's own name, visually hidden inside the label.
      expect(rows[0]!.findAll('label')[0]!.text()).toBe('Oat');
      // Pills have no disc at all, and their label is the visible text.
      expect(rows[1]!.findAll('[data-part="swatch"]')).toHaveLength(0);
      expect(rows[1]!.findAll('label')[0]!.text()).toBe('XS');
      expect(rows.every((row) => row.attributes('data-option-metadata') === undefined)).toBe(true);
    });

    /**
     * The defect the `kind` field exists to remove, at the rendering layer: an option a merchant
     * named "Colour" and left on None is a list of words. The values even carry colours here — a
     * store that set them and then switched the option back — and the picker still draws pills,
     * because what is shown follows the merchant's choice and nothing else.
     */
    it('draws pills for an option named for a colour whose kind is none', async () => {
      const wrapper = await mountReady(mock, {
        storefront: storefrontWith({
          options: [
            option({
              name: 'colour',
              label: 'Colour',
              kind: 'none',
              values: [
                { value: 'oat', label: 'Oat', swatch: '#d8cbb0', available: true },
                { value: 'moss', label: 'Moss', swatch: '#6b7a4f', available: true },
              ],
            }),
          ],
        }),
      });

      const row = wrapper.get('[data-option-kind="none"]');
      expect(row.findAll('[data-part="swatch"]')).toHaveLength(0);
      expect(row.findAll('label').map((label) => label.text())).toEqual(['Oat', 'Moss']);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('draws a custom option as pills and exposes the merchant’s own name for it', async () => {
      const wrapper = await mountReady(mock, {
        storefront: storefrontWith({
          options: [
            option({
              name: 'fabric',
              label: 'Fabric',
              kind: 'custom',
              metadata: 'fabric-chip',
              values: [
                { value: 'merino', label: 'Merino', available: true },
                { value: 'lambswool', label: 'Lambswool', available: true },
              ],
            }),
          ],
        }),
      });

      const row = wrapper.get('[data-option-kind="custom"]');
      expect(row.attributes('data-option-metadata')).toBe('fabric-chip');
      expect(row.findAll('[data-part="swatch"]')).toHaveLength(0);
      expect(row.findAll('label').map((label) => label.text())).toEqual(['Merino', 'Lambswool']);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    /**
     * **A Color option whose colours are not set reads its values out loud.** The swatch control
     * hides every value's name in `sr-only` text (`VariantPicker`'s own spec rule — the disc *is*
     * the name), so a picker with nothing to paint would be a row of identical empty circles a
     * sighted shopper cannot choose between. Studio's colour control is clearable and the platform
     * leaves the colour nullable, so this is an ordinary state, not a corrupt one: the option keeps
     * `kind: 'color'` and draws pills with visible labels.
     */
    it('draws a colour option with no colours set as labelled pills, not blank discs', async () => {
      const wrapper = await mountReady(mock, {
        storefront: storefrontWith({
          options: [
            option({
              name: 'colour',
              label: 'Colour',
              kind: 'color',
              values: [
                { value: 'oat', label: 'Oat', available: true },
                { value: 'moss', label: 'Moss', available: true },
              ],
            }),
          ],
        }),
      });

      const row = wrapper.get('[data-option-kind="color"]');
      expect(row.findAll('[data-part="swatch"]')).toHaveLength(0);
      expect(row.findAll('label').map((label) => label.text())).toEqual(['Oat', 'Moss']);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    /**
     * One colour is enough, and the value without one keeps its place rather than disappearing — a
     * variant a shopper can buy must stay buyable. Its disc simply carries no background, the way an
     * uncoloured row survives in a filter panel's colour group.
     */
    it('keeps a colourless value inside a swatch group, uncoloured', async () => {
      const wrapper = await mountReady(mock, {
        storefront: storefrontWith({
          options: [
            option({
              name: 'colour',
              label: 'Colour',
              kind: 'color',
              values: [
                { value: 'oat', label: 'Oat', swatch: '#d8cbb0', available: true },
                { value: 'unset', label: 'Unset', available: true },
              ],
            }),
          ],
        }),
      });

      const swatches = wrapper.get('[data-option-kind="color"]').findAll('[data-part="swatch"]');
      expect(swatches).toHaveLength(2);
      expect(swatches[0]!.attributes('style')).toContain('rgb(216, 203, 176)');
      expect(swatches[1]!.attributes('style')).toBeUndefined();
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    /**
     * Spec Layout, Pickers places the link "at the far end" of *the* legend row, singular. Gating it
     * on the control (`type === 'pills'`) gave every pills option one, so Size plus a `custom`
     * "Fabric" option rendered the link twice. `findAll`, not `get`: `get` returns the first match
     * and cannot see a duplicate, which is why the existing assertion missed this.
     */
    it('shows the size guide link once, even with two pills options', async () => {
      const wrapper = await mountReady(
        { ...mock, sizeGuideHref: '/pages/size-guide' },
        {
          storefront: storefrontWith({
            options: [
              option({
                name: 'size',
                label: 'Size',
                kind: 'none',
                values: [{ value: 'm', label: 'M', available: true }],
              }),
              option({
                name: 'fabric',
                label: 'Fabric',
                kind: 'custom',
                metadata: 'fabric-chip',
                values: [{ value: 'merino', label: 'Merino', available: true }],
              }),
            ],
          }),
        }
      );

      expect(wrapper.findAll('a[href="/pages/size-guide"]')).toHaveLength(1);
      // And it sits beside the first pills option — the size option on any ordinary product.
      expect(
        wrapper.get('[data-option-kind="none"]').find('a[href="/pages/size-guide"]').exists()
      ).toBe(true);
    });

    /**
     * Two options can carry the same `name` — the block's own module comment says so, which is why
     * each picker's native radio `name` is suffixed with the block instance id. The link is gated on
     * the option's **position** for exactly that reason; matching on the name would put it back on
     * both rows.
     */
    it('shows the size guide link once even when two options share a name', async () => {
      const values = [{ value: 'm', label: 'M', available: true }];
      const wrapper = await mountReady(
        { ...mock, sizeGuideHref: '/pages/size-guide' },
        {
          storefront: storefrontWith({
            options: [
              option({ name: 'size', label: 'Size', kind: 'none', values }),
              option({ name: 'size', label: 'Inseam', kind: 'none', values }),
            ],
          }),
        }
      );

      expect(wrapper.findAll('a[href="/pages/size-guide"]')).toHaveLength(1);
    });

    /** A product whose every option is swatches gets no link at all, as before. */
    it('shows no size guide link when no option is drawn as pills', async () => {
      const wrapper = await mountReady(
        { ...mock, sizeGuideHref: '/pages/size-guide' },
        {
          storefront: storefrontWith({
            options: [
              option({
                name: 'colour',
                label: 'Colour',
                kind: 'color',
                values: [{ value: 'oat', label: 'Oat', swatch: '#d8cbb0', available: true }],
              }),
            ],
          }),
        }
      );

      expect(wrapper.find('a[href="/pages/size-guide"]').exists()).toBe(false);
    });
  });

  describe('stock states', () => {
    it('reads in stock for the demo product, axe-clean', async () => {
      const wrapper = await mountReady(mock);
      expect(statusLine(wrapper).text()).toContain('In stock, ready to ship');
      expect(addToCart(wrapper).text()).toContain('Add to cart · $96.00');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('reads low stock only at or below the threshold, never with it off', async () => {
      const low = await mountReady(mock, { storefront: storefrontWith({ inventory: 2 }) });
      expect(statusLine(low).text()).toContain('Low stock: only 2 left in Oat / XS');
      expect(await axe(low.element)).toHaveNoViolations();

      const above = await mountReady(mock, { storefront: storefrontWith({ inventory: 4 }) });
      expect(above.text()).not.toContain('Low stock');

      const off = await mountReady(
        { ...mock, lowStockThreshold: 'off' },
        { storefront: storefrontWith({ inventory: 2 }) }
      );
      expect(off.text()).not.toContain('Low stock');
      expect(statusLine(off).text()).toContain('In stock, ready to ship');
    });

    it('swaps the button for Notify me and hides the stepper when sold out, axe-clean', async () => {
      const wrapper = await mountReady(mock, {
        storefront: storefrontWith({ stock: 'out', inventory: 0 }),
      });
      expect(statusLine(wrapper).text()).toContain('Sold out in Oat / XS');
      expect(addToCart(wrapper).text()).toContain('Notify me');
      expect(wrapper.find('[role="spinbutton"]').exists()).toBe(false);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('reads back-order with the ship date for a made-to-order product, axe-clean', async () => {
      const wrapper = await mountReady(mock, {
        storefront: storefrontWith({ stock: 'preorder', shipsBy: '14 October' }),
      });
      expect(statusLine(wrapper).text()).toContain('Back-order: ships by 14 October');
      expect(statusLine(wrapper).text()).toContain('we reserve one from the next batch');
      expect(addToCart(wrapper).text()).toContain('Back-order');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });

  describe('quantity', () => {
    it('puts the heart beside the stepper and lets Add to cart wrap only when its label does not fit', async () => {
      const wrapper = await mountReady(mock);
      const row = wrapper.get('[data-eldra-product-actions]');
      // DOM order is reading order: quantity, save, add.
      const order = [...row.element.children].map((child) =>
        child.querySelector('[role="spinbutton"]')
          ? 'quantity'
          : child.getAttribute('aria-pressed') !== null
            ? 'save'
            : child.querySelector('button[type="submit"]')
              ? 'add'
              : '?'
      );
      expect(order).toEqual(['quantity', 'save', 'add']);
      // No breakpoint forces the button onto a row of its own: it wraps when it does not fit.
      const add = row.element.children[2]!;
      expect(add.className).toContain('min-w-max');
      expect(add.className).not.toMatch(/basis-full|order-last/);
      expect(row.classes()).toContain('flex-wrap');
      wrapper.unmount();
    });

    it('follows inventory for its maximum and marks the limits aria-disabled', async () => {
      const wrapper = await mountReady(
        { ...mock, lowStockThreshold: 'off' },
        { storefront: storefrontWith({ inventory: 2 }) }
      );
      const field = wrapper.get('[role="spinbutton"]');
      expect(field.attributes('aria-valuemax')).toBe('2');
      expect(field.attributes('aria-valuenow')).toBe('1');

      const decrease = wrapper.get('[data-part="decrease"]');
      const increase = wrapper.get('[data-part="increase"]');
      expect(decrease.attributes('aria-disabled')).toBe('true');
      expect(increase.attributes('aria-disabled')).toBeUndefined();

      await increase.trigger('click');
      expect(wrapper.get('[role="spinbutton"]').attributes('aria-valuenow')).toBe('2');
      expect(wrapper.get('[data-part="increase"]').attributes('aria-disabled')).toBe('true');
      expect(wrapper.get('[data-part="decrease"]').attributes('aria-disabled')).toBeUndefined();
    });

    it('is hidden entirely when showQuantity is off', async () => {
      const wrapper = await mountReady({ ...mock, showQuantity: false });
      expect(wrapper.find('[role="spinbutton"]').exists()).toBe(false);
    });
  });

  it('adds the selected variant and quantity to the cart', async () => {
    const storefront = storefrontWith();
    const wrapper = await mountReady(mock, { storefront });
    await wrapper.get('[data-part="increase"]').trigger('click');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(storefront.cart.lines.value).toHaveLength(1);
    expect(storefront.cart.lines.value[0]!.quantity).toBe(2);
  });

  it('offers the store currency in place of adding a product with no price in the chosen one', async () => {
    const storefront = storefrontWith({
      price: { amount: 96, compareAt: null, currency: 'USD', soldInCurrency: false },
    });
    storefront.currency.offered.value = ['USD', 'EUR'];
    storefront.currency.started.value = true;
    storefront.currency.choose('EUR');
    await vi.waitFor(() => expect(storefront.currency.active.value).toBe('EUR'));
    const wrapper = await mountReady(mock, { storefront });

    expect(wrapper.get('[data-eldra-not-sold]').text()).toBe('Not available in EUR.');
    expect(addToCart(wrapper).attributes('disabled')).toBeUndefined();
    expect(addToCart(wrapper).text()).toBe('Shop in USD');
    expect(wrapper.find('[data-part="quantity"]').exists()).toBe(false);
    expect(await axe(wrapper.element)).toHaveNoViolations();

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(storefront.cart.lines.value).toHaveLength(0);
    expect(storefront.currency.active.value).toBe('USD');
  });

  it('4662896775: reads the product again when it is already in the store currency', async () => {
    const storefront = storefrontWith({
      price: { amount: 96, compareAt: null, currency: 'USD', soldInCurrency: false },
    });
    const refreshes: number[] = [];
    const product = storefront.catalog.product;
    storefront.catalog.product = (handle) => {
      const result = product(handle);
      return {
        ...result,
        refresh: async () => {
          refreshes.push(1);
        },
      };
    };
    storefront.currency.started.value = true;
    const wrapper = await mountReady(mock, { storefront });
    expect(storefront.currency.active.value).toBe('USD');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(refreshes).toHaveLength(1);
  });

  it('says the cart will switch when there is one', async () => {
    const storefront = storefrontWith({
      price: { amount: 96, compareAt: null, currency: 'USD', soldInCurrency: false },
    });
    storefront.currency.offered.value = ['USD', 'EUR'];
    storefront.currency.started.value = true;
    storefront.currency.choose('EUR');
    await vi.waitFor(() => expect(storefront.currency.active.value).toBe('EUR'));
    await storefront.cart.add({ productId: 'p', variantId: 'v', quantity: 1 });
    const wrapper = await mountReady(mock, { storefront });
    expect(wrapper.text()).toContain('Your cart will switch to USD.');
  });

  it("holds Add to cart while the visitor's currency is still being applied", async () => {
    const storefront = storefrontWith();
    storefront.currency.offered.value = ['USD', 'EUR'];
    const wrapper = await mountReady(mock, { storefront });
    expect(storefront.currency.pending.value).toBe(true);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(storefront.cart.lines.value).toHaveLength(0);
    expect(addToCart(wrapper).attributes('aria-busy')).toBe('true');
  });

  it('formats the price in the currency it carries', async () => {
    const storefront = storefrontWith({
      price: { amount: 19.9, compareAt: null, currency: 'EUR' },
    });
    const wrapper = await mountReady(mock, { storefront });
    expect(addToCart(wrapper).text()).toContain('€19.90');
  });

  it('toggles the wishlist button aria-pressed', async () => {
    const wrapper = await mountReady(mock);
    const button = wrapper.get('button[aria-pressed]');
    expect(button.attributes('aria-pressed')).toBe('false');
    expect(button.attributes('aria-label')).toBe('Save Merino crew sweater to wishlist');

    await button.trigger('click');
    expect(wrapper.get('button[aria-pressed]').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('button[aria-pressed]').attributes('aria-label')).toBe(
      'Remove Merino crew sweater from wishlist'
    );
  });

  /**
   * The heart's own feedback. `aria-pressed` flipping is all a mouse user gets from a 20px outline
   * icon in the corner of the buy box — the same "the button looks like it did nothing" problem the
   * add-to-cart toast exists for, and the reason the save is confirmed in words.
   */
  it('confirms a save with a toast offering the wishlist', async () => {
    const wrapper = await mountReady(mock);
    await wrapper.get('button[aria-pressed]').trigger('click');

    expect(toasts()).toEqual([{ title: 'Saved to wishlist', variant: 'success' }]);
    expect(toastAction()).toEqual({ label: 'View wishlist', href: '/wishlist' });
  });

  /**
   * **The toast's offer has to be in the language the shopper is reading.** `@eldrajs/ui`'s `Toast`
   * renders a `{ label, href }` action as a plain `<a href>` — no router, so `EldraRouterLink` is
   * not in the path and cannot prefix it. A shopper saving a product on `/is-IS/products/...` who
   * followed an unprefixed offer would land on the English wishlist, which is also a page whose
   * saved list is the same `localStorage` — so the mistake looks like nothing but a language
   * change, and nothing else in this suite sees it. The add-to-cart toast's own fallback
   * destination (no drawer hosted) is the same decision.
   */
  it('offers the wishlist and the cart in the active locale', async () => {
    const locales = {
      active: 'is-IS',
      defaultLocale: 'en-US',
      supported: ['en-US', 'is-IS'],
      path: (href: string) => (href.startsWith('/') ? `/is-IS${href}` : href),
    };
    const wrapper = await mountReady(mock, { locales });
    await wrapper.get('button[aria-pressed]').trigger('click');

    // The copy is Icelandic too: `useT()` reads the same active locale, so the label and the
    // destination of one offer can never disagree about which language the shopper is in.
    expect(toastAction()).toEqual({ label: isIS.wishlist.view, href: '/is-IS/wishlist' });

    // And the cart offer, on the prerendered state where no drawer is hosted and the toast's
    // action is a link rather than a button.
    useToast().clear();
    const noDrawer = await mountReady(mock, { locales });
    await addToCart(noDrawer).trigger('click');
    await flushPromises();
    expect(toastAction()).toEqual({ label: isIS.cart.viewCart, href: '/is-IS/cart' });
  });

  /** A removal has nothing to offer: the product just left the list, so there is nothing there to
   *  go and look at, and pressing the heart again is already the undo. */
  it('says a removal happened, and offers nothing with it', async () => {
    const wrapper = await mountReady(mock);
    await wrapper.get('button[aria-pressed]').trigger('click');
    await wrapper.get('button[aria-pressed]').trigger('click');

    expect(toasts()).toEqual([{ title: 'Removed from wishlist', variant: 'success' }]);
    expect(toastAction()).toBeUndefined();
  });

  /** One `id` for both sentences: two toasts that contradict each other must never be on screen
   *  together, and the primitive keeps at most three. */
  it('replaces its own toast instead of stacking contradicting ones', async () => {
    const wrapper = await mountReady(mock);
    await wrapper.get('button[aria-pressed]').trigger('click');
    await wrapper.get('button[aria-pressed]').trigger('click');
    await wrapper.get('button[aria-pressed]').trigger('click');

    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]!.title).toBe('Saved to wishlist');
  });

  /** The list outlives the page: the store writes through to `localStorage`, so a shopper who
   *  saved a product and navigated away still has it. */
  it('leaves the saved handle in the browser, not just in the page', async () => {
    const wrapper = await mountReady(mock);
    await wrapper.get('button[aria-pressed]').trigger('click');

    expect(JSON.parse(localStorage.getItem('eldra.storefront.wishlist') ?? 'null')).toEqual([
      'merino-crew-sweater',
    ]);
  });

  it('hides the wishlist button when the field is off', async () => {
    const wrapper = await mountReady({ ...mock, showWishlist: false });
    expect(wrapper.find('button[aria-pressed]').exists()).toBe(false);
  });

  describe('back-in-stock dialog', () => {
    const soldOut = () => storefrontWith({ stock: 'out', inventory: 0 });

    async function open(wrapper: Wrapper) {
      const button = addToCart(wrapper);
      button.element.focus();
      await wrapper.get('form').trigger('submit');
      await flushPromises();
      return button;
    }

    it('opens on Notify me, focuses the email field, and Esc returns focus', async () => {
      const wrapper = await mountReady(mock, { storefront: soldOut() });
      const opener = await open(wrapper);

      const dialog = wrapper.get('dialog[aria-labelledby]');
      expect(dialog.attributes('open')).toBe('');
      await flushPromises();
      await nextTick();
      const email = dialog.get<HTMLInputElement>('input[type="email"]');
      expect(document.activeElement).toBe(email.element);
      expect(await axe(wrapper.element)).toHaveNoViolations();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await new Promise((resolve) => setTimeout(resolve));
      await nextTick();
      expect(wrapper.get('dialog[aria-labelledby]').attributes('open')).toBeUndefined();
      expect(document.activeElement).toBe(opener.element);
    });

    it('refuses a malformed address before anything is sent', async () => {
      const wrapper = await mountReady(mock, { storefront: soldOut() });
      await open(wrapper);
      const dialog = wrapper.get('dialog[aria-labelledby]');
      await dialog.get('input[type="email"]').setValue('not-an-address');
      await dialog.get('form').trigger('submit');
      await flushPromises();
      expect(dialog.text()).toContain('Enter an email address like name@example.com.');
    });

    it('says the address is wrong once the field is left, sends nothing, with no axe violations', async () => {
      const storefront = soldOut();
      const notify = vi.fn(storefront.catalog.notifyBackInStock);
      storefront.catalog.notifyBackInStock = notify;
      const wrapper = await mountReady(mock, { storefront });
      await open(wrapper);
      const dialog = wrapper.get('dialog[aria-labelledby]');
      const email = dialog.get('input[type="email"]');
      await email.setValue('not-an-address');
      await email.trigger('blur');
      await flushPromises();
      expect(email.attributes('aria-invalid')).toBe('true');
      expect(dialog.text()).toContain('Enter an email address like name@example.com.');

      await dialog.get('form').trigger('submit');
      await flushPromises();
      expect(notify).not.toHaveBeenCalled();
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('confirms a successful sign-up', async () => {
      const wrapper = await mountReady(mock, { storefront: soldOut() });
      await open(wrapper);
      const dialog = wrapper.get('dialog[aria-labelledby]');
      await dialog.get('input[type="email"]').setValue('maren@example.com');
      await dialog.get('form').trigger('submit');
      await flushPromises();
      expect(dialog.text()).toContain('we will email you as soon as it is back');
    });

    it('explains a store that does not support back-in-stock emails', async () => {
      const storefront = soldOut();
      storefront.catalog.notifyBackInStock = async () => ({
        ok: false as const,
        reason: 'unsupported' as const,
      });
      const wrapper = await mountReady(mock, { storefront });
      await open(wrapper);
      const dialog = wrapper.get('dialog[aria-labelledby]');
      await dialog.get('input[type="email"]').setValue('maren@example.com');
      await dialog.get('form').trigger('submit');
      await flushPromises();
      expect(dialog.text()).toContain('Back-in-stock emails are not set up for this store yet.');
    });
  });

  /** The `tabs` entries render as an accordion now (the design's Details / Care / Delivery and
   *  returns rows), the first one open — each row a native disclosure. */
  describe('maker line', () => {
    it('names the maker above the title, linked to a search for them', async () => {
      const wrapper = await mountReady(mock);
      const link = wrapper.get('[data-product-maker] a');
      expect(link.text()).toBe('Fell & Fleece');
      expect(link.attributes('href')).toBe('/search?q=Fell%20%26%20Fleece');
      const maker = wrapper.get('[data-product-maker]').element;
      const title = wrapper.get('h1').element;
      expect(maker.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('draws no maker line for a product without one', async () => {
      const wrapper = await mountReady(mock, { storefront: storefrontWith({ vendor: undefined }) });
      expect(wrapper.find('[data-product-maker]').exists()).toBe(false);
    });
  });

  describe('details accordion', () => {
    const rows = (wrapper: Wrapper) => wrapper.findAll('details');
    const summaries = (wrapper: Wrapper) => wrapper.findAll('details > summary');

    it('renders one row per entry under an h2 each, only the first open', async () => {
      const wrapper = await mountReady(mock);
      expect(summaries(wrapper).map((summary) => summary.text())).toEqual([
        'Details',
        'Care',
        'Delivery and returns',
      ]);
      expect(rows(wrapper).map((row) => row.attributes('open') !== undefined)).toEqual([
        true,
        false,
        false,
      ]);
      expect(summaries(wrapper).map((summary) => summary.find('h2').text())).toEqual([
        'Details',
        'Care',
        'Delivery and returns',
      ]);
      expect(wrapper.text()).toContain('100% extra-fine Merino wool');
    });

    it('draws a body of bold-labelled facts as a two-column definition list', async () => {
      const wrapper = await mountReady(mock);
      const row = rows(wrapper)[0]!;
      const list = row.get('dl');
      expect(list.classes()).toEqual(expect.arrayContaining(['grid', 'grid-cols-[auto_1fr]']));
      expect(list.findAll('dt').map((term) => term.text())).toEqual([
        'Material',
        'Fit',
        'Weight',
        'Made in',
      ]);
      expect(list.findAll('dd')[0]!.text()).toBe('100% extra-fine Merino wool, 17.5 micron');
      // The facts replace the list, never sit beside a second copy of it.
      expect(row.find('ul').exists()).toBe(false);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('renders any other body as its rich text', async () => {
      const wrapper = await mountReady(mock);
      // Care is a plain bullet list (no bold labels): it stays a list.
      const care = rows(wrapper)[1]!;
      expect(care.find('dl').exists()).toBe(false);
      expect(care.find('ul').exists()).toBe(true);
    });

    it('keeps the facts as editable rich text in the editor', async () => {
      const wrapper = await mountReady(mock, { editing: true });
      const row = rows(wrapper)[0]!;
      expect(row.find('dl').exists()).toBe(false);
      expect(row.find('ul').exists()).toBe(true);
    });

    it('opens and closes a row from the keyboard, its summary being the one tab stop', async () => {
      const wrapper = await mountReady(mock);
      const care = summaries(wrapper)[1]!;
      (care.element as HTMLElement).focus();
      expect(document.activeElement).toBe(care.element);
      // A browser turns Enter/Space on a focused <summary> into a click that toggles its <details>.
      await care.trigger('click');
      await nextTick();
      expect(rows(wrapper)[1]!.attributes('open')).toBeDefined();
      await care.trigger('click');
      await nextTick();
      expect(rows(wrapper)[1]!.attributes('open')).toBeUndefined();
    });

    it('stays axe-clean with every row open', async () => {
      const wrapper = await mountReady(mock);
      for (const summary of summaries(wrapper).slice(1)) await summary.trigger('click');
      await nextTick();
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('puts Add to cart before the details in reading order', async () => {
      const wrapper = await mountReady(mock);
      const button = addToCart(wrapper).element;
      const first = summaries(wrapper)[0]!.element;
      expect(button.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  describe('quick-add bar', () => {
    it('is absent while the main button is on screen', async () => {
      const wrapper = await mountReady(mock);
      expect(wrapper.find('[role="region"]').exists()).toBe(false);
      expect(wrapper.text()).not.toContain('Quick add');
    });

    it('appears once the main button scrolls out of view, and never duplicates it otherwise', async () => {
      const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
      class StubObserver {
        constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
          observers.push(callback);
        }
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
      (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = StubObserver;

      const wrapper = await mountReady(mock);
      expect(observers).toHaveLength(1);
      expect(wrapper.find('[role="region"]').exists()).toBe(false);

      observers[0]!([{ isIntersecting: false }]);
      await nextTick();
      const bar = wrapper.get('[role="region"]');
      expect(bar.attributes('aria-label')).toBe('Quick add');
      expect(bar.text()).toContain('Merino crew sweater');
      expect(bar.text()).toContain('Oat / XS · $96.00');
      // The quick-add button is the one control that exists only below 48rem, where primary
      // actions are at least 2.75rem tall: it takes the package's `lg` size.
      expect(bar.get('button[type="button"]').classes()).toContain('eldra:control-h-lg');
      expect(await axe(wrapper.element)).toHaveNoViolations();

      observers[0]!([{ isIntersecting: true }]);
      await nextTick();
      expect(wrapper.find('[role="region"]').exists()).toBe(false);
    });

    it('is never rendered when the field is off', async () => {
      const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
      class StubObserver {
        constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
          observers.push(callback);
        }
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
      (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = StubObserver;

      const wrapper = await mountReady({ ...mock, stickyBar: false });
      expect(observers).toHaveLength(0);
      expect(wrapper.find('[role="region"]').exists()).toBe(false);
    });
  });

  describe('no product bound', () => {
    it('renders nothing on the live site', async () => {
      const wrapper = await mountReady(
        { ...mock, productHandle: '' },
        { productHandle: null, attach: false }
      );
      expect(wrapper.find('section').exists()).toBe(false);
      expect(wrapper.text()).toBe('');
    });

    it('shows the "Choose a product" hint in the editor', async () => {
      const wrapper = await mountReady(
        { ...mock, productHandle: '' },
        { productHandle: null, editing: true, attach: false }
      );
      expect(wrapper.text()).toContain('Choose a product');
      expect(wrapper.text()).toContain('On a product template this binds automatically.');
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });
  });

  it('records the product as viewed on mount', async () => {
    const storefront = storefrontWith();
    await mountReady(mock, { storefront });
    expect(storefront.history.recentlyViewed.value[0]).toBe('merino-crew-sweater');
  });

  it('never renders a countdown, a viewer count or manufactured urgency', async () => {
    for (const data of [mock, bare]) {
      const wrapper = await mountReady(data);
      expect(wrapper.html()).not.toMatch(/\d+ (people|viewing)|only today|hurry/i);
    }
  });

  /**
   * The prerendered page's live refresh (`app/storefront/types.ts`): the HTML shipped with this
   * product's real price and stock line, and a few hundred milliseconds after mount the storefront
   * swaps in the backend's current ones. The buy box never redraws for it.
   */
  describe('the volatile refresh', () => {
    /** The demo product, with the result's own flags under the test's control. */
    function refreshable(patch: Partial<StorefrontProduct> = {}) {
      const source = storefrontWith(patch);
      const revalidating = ref<ReadonlySet<VolatileKey>>(new Set());
      const loading = ref(false);
      const pending = ref(false);
      const error = ref<string | null>(null);
      return {
        revalidating,
        loading,
        pending,
        error,
        storefront: {
          ...source,
          catalog: {
            ...source.catalog,
            product: (handle: Parameters<typeof source.catalog.product>[0]) => {
              const result = source.catalog.product(handle);
              return {
                ...result,
                pending,
                loading,
                error,
                revalidating,
              } as unknown as StorefrontResult<StorefrontProduct>;
            },
          },
        } as ReturnType<typeof storefrontWith>,
      };
    }

    it('keeps the price and the stock line, marks both busy and draws a spinner beside each', async () => {
      const { storefront, revalidating } = refreshable();
      const wrapper = await mountReady(mock, { storefront });
      expect(wrapper.text()).toContain('$96.00');

      revalidating.value = new Set(['price', 'stock']);
      await nextTick();

      // The value itself is untouched — this state is a dim and a spinner, never a skeleton.
      expect(wrapper.text()).toContain('$96.00');
      expect(wrapper.text()).toContain('In stock, ready to ship');
      expect(wrapper.find('.eldra-skeleton').exists()).toBe(false);

      const price = wrapper.get('[data-part="root"][aria-busy="true"]');
      expect(price.find('[data-part="spinner"]').exists()).toBe(true);
      expect(wrapper.findAll('[data-part="root"][aria-busy="true"]')).toHaveLength(2);
      // A product page has one price and one stock line, so each announces for itself — unlike a
      // grid, which announces once for all of its cards (`announce: false` there).
      expect(wrapper.findAll('[data-part="srStatus"]').length).toBeGreaterThanOrEqual(2);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('refreshes only the value the storefront named', async () => {
      const { storefront, revalidating } = refreshable();
      const wrapper = await mountReady(mock, { storefront });

      revalidating.value = new Set(['price']);
      await nextTick();

      expect(wrapper.findAll('[data-part="root"][aria-busy="true"]')).toHaveLength(1);
      expect(wrapper.findAll('[data-part="spinner"]')).toHaveLength(1);
    });

    it('draws no skeleton and no error over a product the visitor can already see', async () => {
      const { storefront, pending, loading, error } = refreshable();
      const wrapper = await mountReady(mock, { storefront });

      // Every flag at once, all of them lying about a page that has its product: none of them may
      // replace it. `pending` is the skeleton state and nothing else, and a failed read never
      // regresses a page that already has something to show.
      pending.value = true;
      loading.value = true;
      error.value = 'gateway exploded';
      await nextTick();

      expect(wrapper.text()).toContain('Merino crew sweater');
      expect(wrapper.text()).toContain('$96.00');
      expect(wrapper.text()).not.toContain(enUS.storefront.loading);
      expect(wrapper.text()).not.toContain(enUS.storefront.error);
      expect(wrapper.get('[data-part="root"]').attributes('aria-busy')).toBe('true');
    });
  });

  /**
   * A prerendered page outlives the catalogue it was built from: a visitor can follow a bookmark to
   * a product that has since been deleted. The read answers `null` with no error, which is neither
   * "still loading" nor "we couldn't ask".
   */
  describe('a product that no longer exists', () => {
    it('says so, rather than rendering nothing at all', async () => {
      const source = createDemoStorefront();
      const storefront = {
        ...source,
        catalog: {
          ...source.catalog,
          product: () =>
            ({
              data: ref(null),
              pending: ref(false),
              loading: ref(false),
              error: ref(null),
              revalidating: ref(new Set()),
              refresh: async () => {},
            }) as unknown as StorefrontResult<StorefrontProduct>,
        },
      } as ReturnType<typeof storefrontWith>;
      const wrapper = await mountReady(mock, { storefront });

      expect(wrapper.text()).toContain(enUS.storefront.notFound);
      expect(wrapper.text()).not.toContain(enUS.storefront.loading);
      expect(wrapper.text()).not.toContain(enUS.storefront.error);
      expect(await axe(wrapper.element)).toHaveNoViolations();
    });

    it('stays on the loading line while the read has not answered', async () => {
      const source = createDemoStorefront();
      const storefront = {
        ...source,
        catalog: {
          ...source.catalog,
          product: () =>
            ({
              data: ref(null),
              pending: ref(true),
              loading: ref(true),
              error: ref(null),
              revalidating: ref(new Set()),
              refresh: async () => {},
            }) as unknown as StorefrontResult<StorefrontProduct>,
        },
      } as ReturnType<typeof storefrontWith>;
      const wrapper = await mountReady(mock, { storefront });

      expect(wrapper.text()).toContain(enUS.storefront.loading);
      expect(wrapper.text()).not.toContain(enUS.storefront.notFound);
    });
  });
});

describe('with the store currency turned off (WS-1399)', () => {
  function storefrontOffering(patch: Partial<StorefrontProduct>) {
    const source = createDemoStorefront({
      commerce: {
        currency: 'USD',
        taxInclusivePricing: false,
        defaultTaxRate: 0,
        currencies: ['EUR', 'GBP'],
        defaultCurrency: 'EUR',
      },
    });
    return {
      ...source,
      catalog: {
        ...source.catalog,
        product: (handle: Parameters<typeof source.catalog.product>[0]) => {
          const result = source.catalog.product(handle);
          return {
            ...result,
            data: computed(() => (result.data.value ? { ...result.data.value, ...patch } : null)),
          };
        },
      },
    } as ReturnType<typeof storefrontWith>;
  }
  const notSoldPrice = { amount: 96, compareAt: null, currency: 'USD', soldInCurrency: false };

  it('offers the default currency, not the store currency, as the way out', async () => {
    const storefront = storefrontOffering({ price: notSoldPrice });
    storefront.currency.started.value = true;
    storefront.currency.choose('GBP');
    await vi.waitFor(() => expect(storefront.currency.active.value).toBe('GBP'));
    const wrapper = await mountReady(mock, { storefront });

    expect(addToCart(wrapper).text()).toBe('Shop in EUR');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(storefront.currency.active.value).toBe('EUR');
  });

  it('shows no way out in the default currency, and holds the button', async () => {
    const storefront = storefrontOffering({ price: notSoldPrice });
    storefront.currency.started.value = true;
    const wrapper = await mountReady(mock, { storefront });

    expect(storefront.currency.active.value).toBe('EUR');
    expect(wrapper.get('[data-eldra-not-sold]').text()).toBe('Not available in EUR.');
    expect(addToCart(wrapper).text()).toBe('Not available in EUR');
    expect(addToCart(wrapper).attributes('disabled')).toBeDefined();
    expect(wrapper.text()).not.toContain('Shop in');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });
});

describe('a product read that failed after a currency change (WS-1399)', () => {
  it("does not take the last currency's availability for the new one", async () => {
    const source = createDemoStorefront({
      commerce: {
        currency: 'USD',
        taxInclusivePricing: false,
        defaultTaxRate: 0,
        currencies: ['EUR', 'GBP'],
        defaultCurrency: 'EUR',
      },
    });
    const refreshes: number[] = [];
    const storefront = {
      ...source,
      catalog: {
        ...source.catalog,
        product: (handle: Parameters<typeof source.catalog.product>[0]) => {
          const result = source.catalog.product(handle);
          const kept = ref<StorefrontProduct | null>(null);
          // The read in GBP answered; the one in EUR failed and left it on screen.
          watch(
            result.data,
            (loaded) => {
              if (loaded !== null && kept.value === null) {
                kept.value = {
                  ...loaded,
                  price: { amount: 96, compareAt: null, currency: 'USD', soldInCurrency: false },
                };
              }
            },
            { immediate: true }
          );
          return {
            ...result,
            data: kept,
            refresh: async () => {
              refreshes.push(1);
            },
          };
        },
      },
    } as ReturnType<typeof storefrontWith>;
    storefront.currency.started.value = true;
    storefront.currency.choose('GBP');
    await vi.waitFor(() => expect(storefront.currency.active.value).toBe('GBP'));
    const wrapper = await mountReady(mock, { storefront });

    storefront.currency.choose('EUR');
    await flushPromises();
    expect(storefront.currency.active.value).toBe('EUR');
    expect(addToCart(wrapper).attributes('disabled')).toBeUndefined();
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(refreshes).toHaveLength(1);
  });
});

/** WS-1525: every price and stock value the page renders is marked for a serve-time rewrite. */
describe('Product detail — live value markers', () => {
  it('marks the price, the stock line, the Add to cart price and its availability', async () => {
    // The demo's variant ids (`merino-crew-sweater::oat::m`) are outside the grammar; a platform
    // id is a UUID.
    const wrapper = await mountReady(mock, { storefront: storefrontWith({ variantId: 'v-1' }) });
    const marked = (marker: string) => wrapper.findAll(`[data-eldra-live="${marker}"]`);
    const product = wrapper.get('[data-eldra-live$=":available"]');
    const productId = product.attributes('data-eldra-live')!.split(':')[1]!;

    expect(product.element.tagName).toBe('BUTTON');
    expect(product.attributes('data-eldra-state')).toBe('true');
    // The `<Price>` and the span inside the Add to cart label: the same record and amount.
    const prices = marked(`product:${productId}:price`);
    expect(prices).toHaveLength(2);
    for (const price of prices) {
      expect(price.text()).toBe('$96.00');
      expect(price.attributes()).toMatchObject({
        'data-eldra-minor': '9600',
        'data-eldra-currency': 'USD',
        'data-eldra-locale': 'en-US',
      });
    }
    expect(addToCart(wrapper).text()).toContain('Add to cart · $96.00');
    expect(wrapper.find(`[data-eldra-live="product:${productId}:compareAt"]`).exists()).toBe(true);
    expect(marked('variant:v-1:stock')[0]?.attributes('data-eldra-state')).toBe('in');
  });

  it('marks no value whose id is outside the grammar, and keeps the baked text', async () => {
    const wrapper = await mountReady(mock);
    expect(wrapper.find('[data-eldra-live$=":stock"]').exists()).toBe(false);
    expect(statusLine(wrapper).text()).toContain('In stock, ready to ship');
  });
});

/**
 * A page built once, in one currency, that the site's router writes in the visitor's (WS-1943,
 * `@eldrajs/sdk/live`): whether the product is sold in that currency is the router's to show, so
 * both states are in the markup and the one that does not apply is `hidden`.
 */
describe('Product detail — a page written in another currency (WS-1943)', () => {
  async function mountIn(sold: boolean) {
    const storefront = storefrontWith(
      sold ? {} : { price: { amount: 96, compareAt: null, currency: 'USD', soldInCurrency: false } }
    );
    storefront.currency.offered.value = ['USD', 'EUR'];
    storefront.currency.started.value = true;
    if (!sold) {
      storefront.currency.choose('EUR');
      await vi.waitFor(() => expect(storefront.currency.active.value).toBe('EUR'));
    }
    return mountReady(mock, { storefront });
  }
  /** Each part marked by whether the product is sold here: its tag, marker and visibility. */
  function soldParts(wrapper: Wrapper) {
    return wrapper.findAll('[data-eldra-sold]').map((part) => ({
      tag: part.element.tagName,
      marker: part.attributes('data-eldra-sold')!.replace(/^product:[^:]+:/, ''),
      hidden: part.attributes('hidden') !== undefined,
    }));
  }

  it('renders both states, the one that does not apply hidden', async () => {
    const sold = await mountIn(true);
    const notice = sold.get('[data-eldra-not-sold]');
    expect(notice.attributes('hidden')).toBeDefined();
    expect(notice.attributes('data-eldra-sold')).toMatch(/^product:.+:false$/);
    expect(JSON.parse(notice.attributes('data-eldra-by-currency')!)).toEqual({
      EUR: 'Not available in EUR.',
      USD: 'Not available in USD.',
    });
    expect(notice.text()).toBe('Not available in USD.');
    expect(addToCart(sold).text()).toContain('Add to cart · $96.00');
    expect(sold.findAll('[data-eldra-product-actions] button[type="submit"]')).toHaveLength(2);
    expect(sold.get('button[type="submit"][hidden]').text()).toBe('Shop in USD');

    const notSold = await mountIn(false);
    expect(notSold.get('[data-eldra-not-sold]').attributes('hidden')).toBeUndefined();
    expect(notSold.get('[data-eldra-not-sold]').text()).toBe('Not available in EUR.');
    expect(addToCart(notSold).text()).toBe('Shop in USD');
    expect(await axe(notSold.element)).toHaveNoViolations();

    // The same parts in the same order, only their visibility flipped: what the router flips.
    const flipped = soldParts(sold).map((part) => ({ ...part, hidden: !part.hidden }));
    expect(soldParts(notSold)).toEqual(flipped);
    expect(soldParts(sold).map((part) => part.tag)).toEqual(
      expect.arrayContaining(['P', 'BUTTON'])
    );
  });

  it('always renders the gallery sale flag, shown by the sale marker', async () => {
    const plain = await mountReady(mock, {
      storefront: storefrontWith({ price: { amount: 96, compareAt: null, currency: 'USD' } }),
    });
    const flag = plain.get('[data-eldra-gallery-sale]');
    expect(flag.attributes('data-eldra-sale')).toMatch(/^product:.+:price$/);
    expect(flag.attributes('data-eldra-on-sale')).toBe('false');
    expect(flag.classes()).toContain('data-[eldra-on-sale=false]:hidden');

    const sale = await mountReady(mock, {
      storefront: storefrontWith({ price: { amount: 96, compareAt: 128, currency: 'USD' } }),
    });
    expect(sale.get('[data-eldra-gallery-sale]').attributes('data-eldra-on-sale')).toBe('true');
    expect(sale.get('[data-eldra-gallery-sale]').text()).toBe(enUS.product.saleBadge);
  });

  it('changes nothing with one currency', async () => {
    const wrapper = await mountReady(mock);
    expect(wrapper.find('[data-eldra-sold]').exists()).toBe(false);
    expect(wrapper.find('[data-eldra-not-sold]').exists()).toBe(false);
    expect(wrapper.findAll('[data-eldra-product-actions] button[type="submit"]')).toHaveLength(1);
  });
});

/**
 * WS-2067: a product read that names each variant's option values. Moss is sold out in every size,
 * XL in every colour, and Charcoal in L alone; Clay costs more than the rest.
 */
describe('Product detail: the picked combination', () => {
  const COLOURS = ['oat', 'charcoal', 'clay', 'moss'];
  const SIZES = ['xs', 's', 'm', 'l', 'xl'];
  const variants: NonNullable<StorefrontProduct['variants']> = COLOURS.flatMap((colour) =>
    SIZES.map((size) => {
      const buyable =
        colour !== 'moss' && size !== 'xl' && !(colour === 'charcoal' && size === 'l');
      return {
        sku: `${colour}-${size}`,
        barcode: null,
        price: colour === 'clay' ? 110 : 96,
        compareAt: null,
        stock: buyable ? ('in' as const) : ('out' as const),
        id: `merino-crew-sweater::${colour}::${size}`,
        options: { colour, size },
        buyable,
        inventory: null,
      };
    })
  );
  const withVariants = () => storefrontWith({ variants });

  /** A value's label by its exact name, so "M" never finds "Moss". */
  function labelNamed(wrapper: Wrapper, name: string) {
    return wrapper.findAll('label').find((candidate) => {
      const text = candidate.text().trim();
      return text === name || text.startsWith(`${name},`);
    })!;
  }
  function pick(wrapper: Wrapper, name: string) {
    return labelNamed(wrapper, name).get<HTMLInputElement>('input[type="radio"]');
  }
  function soldOutLabel(wrapper: Wrapper, name: string): boolean {
    return labelNamed(wrapper, name).text().includes(', sold out');
  }

  it('opens on the variant the read opens on', async () => {
    const wrapper = await mountReady(mock, { storefront: withVariants() });
    expect(pick(wrapper, 'Oat').element.checked).toBe(true);
    expect(pick(wrapper, 'M').element.checked).toBe(true);
  });

  it('crosses out every size of a colour sold out in all of them, and claims no other size', async () => {
    const wrapper = await mountReady(mock, { storefront: withVariants() });
    await pick(wrapper, 'Moss').setValue();
    await nextTick();
    for (const size of ['XS', 'S', 'M', 'L', 'XL']) expect(soldOutLabel(wrapper, size)).toBe(true);
    expect(statusLine(wrapper).text()).toBe('Sold out in Moss / M');
  });

  it('reads a sold-out combination as sold out even when each value sells elsewhere', async () => {
    const wrapper = await mountReady(mock, { storefront: withVariants() });
    await pick(wrapper, 'Charcoal').setValue();
    await pick(wrapper, 'L').setValue();
    await nextTick();
    expect(soldOutLabel(wrapper, 'L')).toBe(true);
    expect(soldOutLabel(wrapper, 'S')).toBe(false);
    expect(statusLine(wrapper).text()).toContain('Sold out in Charcoal / L');
    expect(statusLine(wrapper).text()).toContain('Other options are in stock.');
    expect(addToCart(wrapper).text()).toContain('Notify me');
  });

  it('adds the variant the shopper picked, not the one the page opened on', async () => {
    const storefront = withVariants();
    const add = vi.spyOn(storefront.cart, 'add');
    const wrapper = await mountReady(mock, { storefront });
    await pick(wrapper, 'Charcoal').setValue();
    await pick(wrapper, 'S').setValue();
    await nextTick();
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(add).toHaveBeenCalledOnce();
    expect(add.mock.calls[0]![0]).toMatchObject({
      variantId: 'merino-crew-sweater::charcoal::s',
    });
  });

  it('shows the price of a variant the read prices differently', async () => {
    const wrapper = await mountReady(mock, { storefront: withVariants() });
    expect(addToCart(wrapper).text()).toContain('$96.00');
    await pick(wrapper, 'Clay').setValue();
    await nextTick();
    expect(addToCart(wrapper).text()).toContain('$110.00');
  });
});
