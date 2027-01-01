<script setup lang="ts">
/**
 * Product detail · the product page's buy box (spec `02-blocks.md` "Product detail", 3172–3300):
 * gallery, title, price, rating, variant pickers, honest stock status, quantity, add to cart,
 * delivery notes and description tabs, plus a quick-add bar on narrow widths. The title, price,
 * images, options, inventory and rating all come from `useStorefront()`; the CMS fields decide what
 * the block shows and add the editorial copy around it.
 *
 * **Which product.** `productHandle` is empty on a product template, where the route supplies it
 * (`storefront.route.productHandle`); an author fills it in by hand for a featured-product landing
 * section. With neither, the editor sees the "Choose a product" placeholder and the live site
 * renders nothing (Global Constraints, "Editor vs live").
 *
 * **The layout** is an image mosaic beside a sticky buy panel from 60rem of the block's width,
 * stacked below it: the panel carries the option pills, a pill-shaped quantity stepper with Add to
 * cart and the heart, the delivery promises (`perks`) as a ruled list, and the `tabs` entries as an
 * accordion with the first row open.
 *
 * **`gallery-right` mirrors visually only.** The gallery is first in the DOM in both variants and
 * only the `@min-[60rem]:order-*` utilities swap the columns, so reading and focus order never
 * change (spec Variants, `gallery-right` row).
 *
 * **The buy area is a real `<form>`**, the way a storefront's add-to-cart form always is: the
 * pickers are its radio groups, the stepper its quantity field and Add to cart its submit button,
 * so `Enter` inside the form buys. It is the kit's `Form`, as every starter form is, with
 * `FieldVariantPicker` and `FieldQuantityStepper`; the page itself still reads `selection` and
 * `quantity`, which the fields write as they change and which write the fields back when the page
 * changes them (a new product's first available values, a quantity held to the stock).
 *
 * **Each radio group gets a unique native `name`.** `VariantPicker`'s `legend` prop (separate from
 * `name`, see `packages/ui/src/components/variant-picker/VariantPicker.vue`) is what makes this
 * possible without also changing the visible/accessible legend text: `instanceId` (`useUiId()`)
 * combines with `option.name` into the radios' `name` attribute, so two product-detail blocks on
 * one page — or a repeated option name within one — never share a group, while `legend`
 * (`option.label`) keeps reading "Colour", never "Colour v-3".
 *
 * **Stock is derived, never stored** — `stock.ts` owns the four-state rule so the template branches
 * once and the whole matrix is provable without mounting anything. `role="status"`/`aria-live`
 * around it is what announces a variant change politely, and nothing here moves focus when the
 * selection changes (spec Acceptance criteria, 4.1.3/3.2.2).
 *
 * **No countdowns, viewer counts or invented urgency** — the block has no fields for them on
 * purpose (spec Do/Don't).
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import {
  Accordion,
  AccordionItem,
  Badge,
  Button,
  Container,
  Dialog,
  EditorPlaceholder,
  FieldWrapper,
  Link,
  Price,
  Rating,
  Section,
  StockBadge,
  useToast,
} from '@eldrajs/ui';
import {
  FieldInput,
  FieldQuantityStepper,
  FieldVariantPicker,
  Form,
  type FormValues,
} from '@eldrajs/ui/vee-validate';
import { EMAIL_RULES } from '../../app/utils/trimmedRule';
import { authorText } from '../../app/utils/authorText';
import { EldraRichText, useEldraLocale } from '@eldrajs/theme-vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useWishlist } from '../../app/composables/useWishlist';
import { useStorefrontFeedback } from '../../app/composables/useStorefrontFeedback';
import { CART_ADD_TOAST_ID, isOutOfStock, WISHLIST_TOAST_ID } from '../../app/storefront/feedback';
import { roundMoney, useMoney } from '../../app/storefront/money';
import type { StorefrontPrice, StorefrontProductVariant } from '../../app/storefront/types';
import { I18nT, useI18n } from 'vue-i18n';
import {
  currencyTextAttributes,
  liveSaleAttributes,
  liveSoldAttributes,
  liveStateAttributes,
} from '@eldrajs/sdk/live';
import { useUiId } from '../../app/composables/useUiId';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { isInternalHref, safeHref } from '../../app/utils/links';
import Gallery from './parts/Gallery.vue';
import StickyBuyBar from './parts/StickyBuyBar.vue';
import { deriveStockLine, type LowStockThreshold } from './stock';
import {
  findVariant,
  otherValueAvailable,
  valueAvailable,
  type SelectableVariant,
} from './selection';
import { specsFromBody, type TabSpec } from './specs';

interface PerkItem {
  icon?: string;
  title?: string;
  text?: string;
}
interface TabItem {
  label?: string;
  body?: { content?: unknown[] } | null;
}

const props = defineProps<{ entry: EldraBlockEntry<'product-detail'> }>();
const { data, entryId } = useBlockData(props, 'product-detail');
const { t } = useI18n();
const editing = useEditing();
const storefront = useStorefront();
/** The saved-for-later list, hydrated after mount — see `useWishlist()` for why the heart is
 *  never pressed in prerendered HTML. */
const wishlist = useWishlist();
const feedback = useStorefrontFeedback();
const toast = useToast();

const titleId = `product-detail-title-${useUiId()}`;
/** Every `VariantPicker` radio group on the page needs a unique native `name`, or two
 *  product-detail blocks (or a repeated `option.name` within one) would join the same group — see
 *  the module doc comment for why `legend` is what keeps the human-readable text ("Colour") out of
 *  that name. */
const instanceId = useUiId();

/* ------------------------------------------------------------------------- */
/* The product                                                               */
/* ------------------------------------------------------------------------- */

const handle = computed<string | null>(() => {
  const chosen = authorText(data.value.productHandle);
  if (chosen !== '') return chosen;
  return storefront.route.productHandle;
});
const productResult = storefront.catalog.product(handle);
const product = computed(() => productResult.data.value);

/**
 * **The prerender contract** (`app/storefront/types.ts`): this page's HTML was built with the
 * product's real title, images, price and stock line, so the three states below are about what the
 * page does *not* have, never about what it already shows.
 *
 * - `showStatus` — the skeleton/loading line, and the "we couldn't load this" line. Only ever with
 *   no product at all: an error over a product the visitor can see keeps the product (the `v-if`
 *   chain in the template puts `product` first, and this reads `product === null` as well so the
 *   rule is stated rather than implied by template order).
 * - `notFound` — the read finished, answered nothing, and did not fail: the handle names a product
 *   this catalogue does not have. A prerendered page outlives its catalogue, so this is a real
 *   visitor state (a bookmarked link to a discontinued product), not only an author mistake.
 * - `revalidating` — the two states in which a fresher value is on its way, both drawn the same
 *   way: the volatile refresh (`StorefrontResult.revalidating`, money and the stock line), and a
 *   *different* product loading over the one on screen (`loading && data !== null`, the handle
 *   changed). The values stay, dimmed with a spinner; the page never regresses to a skeleton for
 *   something it can already show. Both go through `useRevalidating`, which holds them at `false`
 *   until after mount — a hydrating page's result is already `loading` with its payload data in
 *   place, so reading either signal straight through would paint a busy state the server never
 *   wrote (see that composable's own comment).
 */
const showStatus = computed(
  () =>
    handle.value !== null &&
    product.value === null &&
    (productResult.pending.value || productResult.error.value !== null)
);
const notFound = computed(
  () =>
    handle.value !== null &&
    product.value === null &&
    !productResult.pending.value &&
    !productResult.loading.value &&
    productResult.error.value === null
);

/**
 * `Price` and `StockBadge` keep their prerendered value, dim it, draw a spinner beside it and
 * announce the refresh themselves — `announce` is left at its default here, unlike the card lists,
 * because a product page has exactly one price and one stock line to speak about.
 */
const {
  price: priceRevalidating,
  stock: stockRevalidating,
  refreshing,
} = useRevalidating({
  keys: () => productResult.revalidating.value,
  refreshing: () =>
    (productResult.loading.value && product.value !== null) || storefront.currency.pending.value,
});

/**
 * `true` from the first client render onwards, and never on the server — the gate every piece of
 * **shopper** state on this page is read behind (`cartBusy` below; the wishlist's own store keeps
 * the same gate internally, see `useWishlist()`).
 *
 * The rule it enforces: nothing a visitor's own browser knows may reach the prerendered file, and
 * nothing may reach the *first* client render either, because that render is what Nuxt hydrates
 * the file with. A value that differs between the two is a hydration mismatch, and Vue answers one
 * by throwing that subtree away and rendering it again. Gated like this, the same value arrives a
 * tick later as an ordinary reactive update.
 */
const mounted = ref(false);

/** Spec Field → layout mapping: "Mounting records the product in `history.recordView`" — the
 *  `product-carousel` block's `recently-viewed` source is the other half of this. */
onMounted(() => {
  mounted.value = true;
  if (handle.value !== null) storefront.history.recordView(handle.value);
});
watch(handle, (next) => {
  if (next !== null) storefront.history.recordView(next);
});

/* ------------------------------------------------------------------------- */
/* Fields                                                                    */
/* ------------------------------------------------------------------------- */

const galleryRight = computed(() => data.value.variant === 'gallery-right');
const showCategory = computed(() => data.value.showCategory !== false);
const showRatingField = computed(() => data.value.showRating !== false);
const showQuantity = computed(() => data.value.showQuantity !== false);
const showWishlist = computed(() => data.value.showWishlist !== false);
const stickyBarEnabled = computed(() => data.value.stickyBar !== false);
const threshold = computed<LowStockThreshold>(() => data.value.lowStockThreshold ?? '3');
const perks = computed<PerkItem[]>(() =>
  (data.value.perks ?? []).filter((perk: PerkItem) => Boolean(perk.title))
);
const tabs = computed<TabItem[]>(() =>
  (data.value.tabs ?? []).filter((tab: TabItem) => Boolean(tab.label))
);

/**
 * A tab whose body is a list of facts ("**Material** Merino wool", one per bullet) as label/value
 * pairs, for the design's two-column definition list — `null` for any other body, which renders as
 * the rich text it is (`specs.ts` has the rule). In the editor the body is always the rich text, so
 * the author edits the list in place; the published page and every preview draw the `<dl>`.
 */
function tabSpecs(tab: TabItem): TabSpec[] | null {
  return editing.value ? null : specsFromBody(tab.body);
}

const sizeGuideHref = computed(() => safeHref(data.value.sizeGuideHref));
const sizeGuideLabel = computed(
  () => authorText(data.value.sizeGuideLabel) || t('product.sizeGuide')
);
const sizeGuideAs = computed(() =>
  sizeGuideHref.value !== null && isInternalHref(sizeGuideHref.value) ? EldraRouterLink : undefined
);

/**
 * **The product's own category, as one label — never a trail.**
 *
 * The *trail* belongs to `breadcrumbs`, which is the block whose job a trail is and the one that
 * can put the page-tree levels above the catalogue in front of it. Drawing the whole trail here as
 * well meant a page carrying both blocks — the default, since `showCategory` is on unless an author
 * turns it off and so is `breadcrumbs`' `fromProduct` — had the same levels twice, in two `<nav>`s
 * both named "Breadcrumb". One leaf label beside the title is the thing this block actually wants:
 * which shelf this product sits on. See `docs/starter-kit.md`, "The category tree", for how the two
 * fields relate.
 *
 * The leaf comes from the store, not from a field, but it still ends up in an `href`, so it goes
 * through the same `safeHref` gate every author-supplied destination in this theme passes; a
 * destination that does not survive it drops the label rather than rendering a broken link.
 */
/**
 * **The maker line above the title** — the product's brand (`vendor`), linked to a search for it:
 * the one page this theme has that lists a maker's other products. Absent when the catalogue names
 * no brand, never the shop's own name in its place.
 */
const maker = computed<{ label: string; href: string } | null>(() => {
  const vendor = product.value?.vendor?.trim() ?? '';
  if (vendor === '') return null;
  return { label: vendor, href: `/search?q=${encodeURIComponent(vendor)}` };
});

const categoryLeaf = computed<{ label: string; href: string } | null>(() => {
  const leaf = (product.value?.categoryTrail ?? []).at(-1);
  if (leaf === undefined || !leaf.label) return null;
  const href = safeHref(leaf.href);
  return href === null ? null : { label: leaf.label, href };
});

/** Spec States, Minimal row: "With no reviews, the rating is hidden" — and the `showRating` field's
 *  own note, "Hidden anyway when the product has fewer than 3 reviews": an average over one or two
 *  opinions is noise, not information. */
const rating = computed(() => product.value?.rating ?? null);
const showRating = computed(
  () => showRatingField.value && rating.value !== null && rating.value.count >= 3
);

/* ------------------------------------------------------------------------- */
/* Money                                                                     */
/* ------------------------------------------------------------------------- */

/**
 * `money.format` is for the two places a price has to appear *inside* another string — the Add to
 * cart label and the quick-add bar's meta line — where a `<Price>` element cannot go; `money.minor`
 * converts a storefront amount (major units) into the minor units `<Price>` itself reads. Both are
 * bound to the same currency and locale the `<Price>` above the button resolves, so the two can
 * never disagree about the formatting.
 */
const money = useMoney();

const formattedPrice = computed(() =>
  shownPrice.value === null ? '' : money.format(shownPrice.value.amount, shownPrice.value.currency)
);

/**
 * Live value markers (`@eldrajs/sdk/live`) for the price inside the Add to cart label: the same
 * record and amount the `<Price>` above it marks, on a span holding exactly `formattedPrice`.
 */
const formattedPriceLive = computed(() =>
  product.value === null
    ? {}
    : money.live(
        { kind: 'product', id: product.value.productId, field: 'price' },
        product.value.price.amount,
        product.value.price.currency
      )
);

/** No price in the visitor's currency: shown, but not for sale until they shop in the default. */
const notSold = computed(() => product.value?.price.soldInCurrency === false);
const shopperCurrency = computed(() => storefront.currency.active.value ?? '');
const defaultCurrency = computed(() => storefront.currency.defaultCurrency ?? '');
const inDefault = computed(() => shopperCurrency.value === defaultCurrency.value);
// A read that failed keeps the last currency's answer on screen; only one made in this currency can say it is sold nowhere.
const readIn = ref(shopperCurrency.value);
watch(
  () => productResult.data.value,
  () => {
    readIn.value = shopperCurrency.value;
  }
);
// Every product has a price in the store's own currency, so only a default that is not it can lack one for real.
const notSoldAnywhere = computed(
  () =>
    notSold.value &&
    inDefault.value &&
    readIn.value === shopperCurrency.value &&
    defaultCurrency.value !== storefront.currency.base
);
const cartWillSwitch = computed(
  () => notSold.value && !notSoldAnywhere.value && storefront.cart.lines.value.length > 0
);

/**
 * **One markup whether or not the product is sold in the page's currency** (WS-1943): the site's
 * router may write this page, built in one currency, in another the product is or is not sold in.
 * So with more than one currency offered, the "Not available in …" notice and the price, the
 * saving badge and the quantity, Add to cart and "Shop in …", are all rendered, each marked
 * `data-eldra-sold` (`@eldrajs/sdk/live`) and the ones that do not apply `hidden`; the notice holds
 * its sentence in every offered currency (`data-eldra-by-currency`). The router flips `hidden` and
 * the sentence, and the app hydrating in its currency renders the same.
 */
const soldMarked = computed(
  () =>
    product.value !== null &&
    storefront.currency.offered.value.length > 1 &&
    Object.keys(liveSoldAttributes({ kind: 'product', id: product.value.productId, when: true }))
      .length > 0
);
function soldLive(when: boolean): Record<string, string> {
  return soldMarked.value && product.value !== null
    ? liveSoldAttributes({ kind: 'product', id: product.value.productId, when })
    : {};
}
const soldTrueLive = computed(() => soldLive(true));
const notSoldNoticeLive = computed(() =>
  soldMarked.value
    ? {
        ...soldLive(false),
        ...currencyTextAttributes(
          Object.fromEntries(
            storefront.currency.offered.value.map((code) => [
              code,
              t('currency.notSoldInLong', { currency: code }),
            ])
          )
        ),
      }
    : {}
);
/** Whether a part shown only when the product is sold here (or only when not) is rendered. */
const rendersSold = computed(() => !notSold.value || soldMarked.value);
const rendersNotSold = computed(() => notSold.value || soldMarked.value);

/** Spec States, Sale row: 'The saving badge ("Save $32") is calculated from the two prices, never
 *  typed in.' Only a real sale counts — a `compareAt` at or below the current price is ignored, the
 *  same rule `Price`'s own sale state applies. */
const saving = computed<string | null>(() => {
  const price = shownPrice.value;
  if (price === null) return null;
  // A signed-in customer's own price is never a sale (WS-2066): `Price` shows it as "Your price".
  if (price.listPrice != null && price.listPrice > price.amount) return null;
  const compareAt = price.compareAt ?? null;
  if (compareAt === null || compareAt <= price.amount) return null;
  return money.format(roundMoney(compareAt - price.amount), price.currency);
});
const onSale = computed(() => saving.value !== null);

/**
 * The saving badge in every currency (WS-1943): the site's router may write this page in another
 * currency than it was built in, where the product's sale is another. So the badge is rendered
 * whenever the product can be marked, shown by its sale marker (`data-eldra-on-sale`), with the
 * amount on a span the router writes from the values (`saving`, the compare-at less the price).
 */
const savingSale = computed(() =>
  product.value === null
    ? {}
    : liveSaleAttributes({
        kind: 'product',
        id: product.value.productId,
        field: 'price',
        onSale: onSale.value,
      })
);
const savingMarked = computed(() => Object.keys(savingSale.value).length > 0);
const savingLive = computed(() => {
  const price = shownPrice.value;
  if (product.value === null || price === null) return {};
  const compareAt = price.compareAt ?? price.amount;
  return money.live(
    { kind: 'product', id: product.value.productId, field: 'saving' },
    roundMoney(Math.max(compareAt - price.amount, 0)),
    price.currency
  );
});

/* ------------------------------------------------------------------------- */
/* Options and the selected variant                                          */
/* ------------------------------------------------------------------------- */

/** The product's options as the read answered them: what the selection is seeded from. */
const baseOptions = computed(() => product.value?.options ?? []);
const optionNames = computed(() => baseOptions.value.map((option) => option.name));

/**
 * **The variants a selection resolves against** (WS-2067): every variant the read could name the
 * option values of, narrowed to those sold in the page's currency when any are (as the read's own
 * `priced` set is). Empty from a source that does not say which values a variant has, and then the
 * page works per option value, as it always did.
 */
const selectable = computed<Array<SelectableVariant & StorefrontProductVariant>>(() => {
  const all = product.value?.variants ?? [];
  if (all.length === 0) return [];
  const named = all.filter(
    (variant): variant is StorefrontProductVariant & SelectableVariant =>
      typeof variant.id === 'string' &&
      variant.id !== '' &&
      variant.options !== undefined &&
      typeof variant.buyable === 'boolean'
  );
  if (named.length !== all.length) return [];
  const sold = named.filter((variant) => variant.soldInCurrency !== false);
  return sold.length > 0 ? sold : named;
});
const byCombination = computed(() => selectable.value.length > 0);

/**
 * The options as the pickers draw them: a value is available when it can be bought **together with
 * the values chosen before it** (`selection.ts`), so a sold-out colour crosses out every size.
 */
const options = computed(() => {
  if (!byCombination.value) return baseOptions.value;
  const names = optionNames.value;
  return baseOptions.value.map((option, index) => ({
    ...option,
    values: option.values.map((value) => ({
      ...value,
      available: valueAvailable(selectable.value, names, index, value.value, selection.value),
    })),
  }));
});

/**
 * **Which option's legend row the "Size guide" link sits beside — one row, ever.**
 *
 * Spec Layout, Pickers places the link "at the far end" of *the* legend row, singular. The gate used
 * to be `option.type === 'pills'`, which is a property of the **control** rather than of the option,
 * so every pills option got a link of its own: a product with Size and a `custom` "Fabric" option
 * rendered two identical "Size guide" links. Naming the option is not available — a size option is
 * whatever the merchant called it, in whatever language, which is the guess this whole feature
 * removes — so the link goes to the **first** option drawn as pills, which is the size option on
 * every ordinary product and a harmless single link on any other. A product whose options are all
 * swatches gets none, exactly as before.
 *
 * A **position**, not a name: two options can share one (the module comment above says why that is a
 * shape this block already tolerates), and matching on the name would put the link back on both.
 * `-1` when nothing is drawn as pills, which no index equals.
 */
const sizeGuideOptionIndex = computed(() =>
  options.value.findIndex((option) => option.type === 'pills')
);

/** One selected value per option, keyed by the option's own `name`. */
const selection = ref<Record<string, string>>({});

/**
 * Spec Do/Don't: "Don't pre-select a sold-out variant" — the default is the first *available* value,
 * falling back to the first value only for an option with nothing available at all (which still
 * needs a checked radio, so a shopper can ask to be notified). Re-seeded whenever the product
 * changes, never on every render, so a shopper's own choice survives an unrelated re-render.
 */
watch(
  baseOptions,
  (next) => {
    // The variant the read opens on is the first buyable one (`gateway.ts`), so its own values are
    // a combination that can be bought, which each option's first available value need not be.
    const opening = selectable.value.find((variant) => variant.id === product.value?.variantId);
    const seeded: Record<string, string> = {};
    for (const option of next) {
      const own = opening?.options[option.name];
      if (own !== undefined && option.values.some((value) => value.value === own)) {
        seeded[option.name] = own;
        continue;
      }
      const first = option.values.find((value) => value.available) ?? option.values[0];
      if (first !== undefined) seeded[option.name] = first.value;
    }
    selection.value = seeded;
  },
  { immediate: true }
);

const selectedValues = computed(() =>
  options.value.map((option) =>
    option.values.find((value) => value.value === selection.value[option.name])
  )
);
/** "Oat / M" — what every stock message, the wishlist name and the quick-add bar read. */
const variantLabel = computed(() =>
  selectedValues.value
    .filter((value) => value !== undefined)
    .map((value) => value!.label)
    .join(' / ')
);
/** The variant the shopper has picked, when the read names its variants' values. */
const selectedVariant = computed(() =>
  byCombination.value
    ? findVariant(selectable.value, optionNames.value, selection.value)
    : undefined
);
/** Whether the picked variant is the one the read priced the product and its live values by. */
const pickedIsOwn = computed(
  () => !byCombination.value || selectedVariant.value?.id === product.value?.variantId
);
const variantAvailable = computed(() =>
  byCombination.value
    ? (selectedVariant.value?.buyable ?? false)
    : selectedValues.value.every((value) => value === undefined || value.available)
);
/** The variant an add or a back-in-stock sign-up is for: the picked one, else the read's own. */
const chosenVariantId = computed(() => selectedVariant.value?.id ?? product.value?.variantId ?? '');

/**
 * **The price of what the shopper picked.** The product's own `price` is its opening variant's, and
 * the one live values keep current (including a signed-in customer's own price), so it stands for
 * every variant that costs the same in the read. Only a variant the read prices differently shows
 * its own amounts.
 */
const shownPrice = computed<StorefrontPrice | null>(() => {
  const own = product.value?.price ?? null;
  const picked = selectedVariant.value;
  if (own === null || picked === undefined || pickedIsOwn.value) return own;
  const opening = selectable.value.find((variant) => variant.id === product.value?.variantId);
  if (opening !== undefined && opening.price === picked.price) return own;
  return {
    amount: picked.price,
    compareAt: picked.compareAt,
    ...(picked.listPrice === undefined ? {} : { listPrice: picked.listPrice }),
    ...(picked.currency === undefined ? {} : { currency: picked.currency }),
    ...(picked.soldInCurrency === undefined ? {} : { soldInCurrency: picked.soldInCurrency }),
  };
});

/* ------------------------------------------------------------------------- */
/* Stock                                                                     */
/* ------------------------------------------------------------------------- */

/**
 * The cart refused an add for stock. The product read is the page's source of truth for stock
 * (`gateway.ts` reads real inventory for it), but the cart service is the one that actually
 * commits it: when the two disagree, the cart has just proved it knows something the read did not,
 * and continuing to offer a button that cannot work is the worse of the two errors. So the page
 * holds that one fact locally and shows the sold-out state the spec already defines — Notify me, the
 * sold-out line, no stepper — rather than inventing a fifth state for it.
 *
 * Dropped as soon as anything fresher could contradict it: a product read that came back *different*
 * — which is exactly what "the refresh said otherwise" means, since a refresh that changes nothing
 * keeps every object at its own identity (`app/storefront/volatile.ts`) and has not contradicted
 * anything — or another variant chosen, which is not the variant the backend refused.
 */
const refusedForStock = ref(false);
watch([() => productResult.data.value, variantLabel], () => {
  refusedForStock.value = false;
});

/**
 * `StorefrontProduct.inventory` is the theme's one inventory number (see `app/storefront/types.ts`):
 * the count of the variant this page would sell, or `null` from a store that tracks no units — and
 * also `null` whenever the source cannot say which variant a count belongs to, since "only 2 left in
 * L" about M's two units is worse than no line at all. Either way `null` is what keeps "only N left"
 * off a made-to-order product, and off a product whose count would be guesswork.
 */
const stockLine = computed(() =>
  deriveStockLine({
    stock: refusedForStock.value
      ? 'out'
      : pickedIsOwn.value
        ? (product.value?.stock ?? 'in')
        : (selectedVariant.value?.stock ?? 'out'),
    inventory:
      pickedIsOwn.value && (product.value?.inventory ?? null) !== null
        ? (product.value?.inventory ?? null)
        : (selectedVariant.value?.inventory ?? null),
    othersAvailable: byCombination.value
      ? otherValueAvailable(selectable.value, optionNames.value, selection.value)
      : undefined,
    variantAvailable: variantAvailable.value,
    variantLabel: variantLabel.value,
    threshold: threshold.value,
    shipsBy: product.value?.shipsBy ?? null,
  })
);
/** The line under it. `product.restockNoteOnly` has no text of the theme's, since only the shop knows
 *  when it restocks: it shows once it is written under Theme texts. */
const stockNote = computed(() => {
  const key = stockLine.value.noteKey;
  return key === undefined ? '' : t(key).trim();
});
const soldOut = computed(() => stockLine.value.state === 'out');
const isBackorder = computed(() => stockLine.value.state === 'backorder');

/** Spec States, Back-order row: `warning` with the clock icon. `StockBadge`'s own `preorder` level
 *  draws the clock in `muted` (it serves a quieter product-card context too), so the block asks for
 *  the spec's colour through its `class`, never by patching it. */
const stockClass = computed(() =>
  isBackorder.value ? 'text-warning text-[1rem] font-semibold' : 'text-[1rem] font-semibold'
);
/** The design's stock line is body-sized (1rem, the 1.25rem icon), not the card lists' caption. */
const STOCK_ICON_CLASS = 'size-5';
/** Through a constant, so `test/themeIcons.spec.ts` (which reads `icon: '…'` as an icon name)
 *  does not take the class for one. */
const STOCK_CLASSES = { icon: STOCK_ICON_CLASS };

/* ------------------------------------------------------------------------- */
/* Quantity, cart, wishlist                                                  */
/* ------------------------------------------------------------------------- */

const quantity = ref(1);
/** Spec States, Low stock row: "The stepper maximum matches the inventory." A shopper who already
 *  typed 6 must not keep a quantity the store cannot fill after switching to a thinner variant. */
watch(
  () => stockLine.value.max,
  (max) => {
    if (quantity.value > max) quantity.value = max;
  }
);

/** Each picker's path in the buy form: by position, since an option's name is the merchant's text. */
const optionPath = (index: number): string => `option${index}`;
/** What the buy form starts on: the page's own selection and quantity. */
const buyStart = computed<FormValues>(() => ({
  ...Object.fromEntries(
    options.value.map((option, index) => [optionPath(index), selection.value[option.name] ?? ''])
  ),
  quantity: quantity.value,
}));
const buyForm = ref<{
  form: { values: FormValues; setFieldValue(path: string, value: unknown): void };
} | null>(null);
/**
 * The page changed a value the form holds (a new product's selection, a clamped quantity), or the
 * form has just mounted: a picker field starts on its first available value, so the page's own
 * opening selection (the read's variant, WS-2067) is written once the form is there to take it.
 */
watch(
  [buyStart, buyForm],
  ([next]) => {
    const form = buyForm.value?.form;
    if (!form) return;
    for (const [path, value] of Object.entries(next)) {
      if (form.values[path] !== value) form.setFieldValue(path, value);
    }
  },
  { deep: true }
);
function chooseValue(option: { name: string }, value: unknown): void {
  if (typeof value === 'string') selection.value = { ...selection.value, [option.name]: value };
}
function chooseQuantity(value: unknown): void {
  if (typeof value === 'number') quantity.value = value;
}

/**
 * The cart's own in-flight state, which is a *shopper's* — and therefore gated on mount (see
 * `mounted` above). The cart store asks for whatever cart the browser already remembers as soon as
 * it is created (`app/storefront/cart.ts`'s `init()`, from the storefront plugin's `setup`), so on
 * a reload with a cart in `localStorage` `pending` is already `true` before the app hydrates —
 * while the prerendered file, built with no browser and no cart, says it is not. Read straight
 * through, that put `Button`'s `loading` treatment on the first client render of a page whose HTML
 * has none of it: one "Hydration completed but contains mismatches" on every reload with a cart,
 * and the buy bar re-rendered from scratch. The home page never showed it because the header's
 * count is gated already and nothing else there reads the cart.
 *
 * It costs nothing: before mount there is no cart request a visitor could have started, so the
 * gated value and the real one only ever differ on the render that must not use the real one.
 */
const cartBusy = computed(
  () => mounted.value && (storefront.cart.pending.value || storefront.currency.pending.value)
);

/** The button's label when the product is not sold in the shopper's currency. */
const notSoldLabel = computed(() =>
  notSoldAnywhere.value
    ? t('currency.notSoldIn', { currency: defaultCurrency.value })
    : t('currency.shopIn', { currency: defaultCurrency.value })
);
/** The button's label when it is: Add to cart, Notify me, Backorder. */
const soldLabel = computed(() => {
  if (soldOut.value) return t('product.notifyMe');
  if (isBackorder.value) return t('product.backorder');
  return t('product.addToCart', { price: formattedPrice.value });
});
const addToCartLabel = computed(() => (notSold.value ? notSoldLabel.value : soldLabel.value));
/** The label is the one that carries the price, so the price is drawn as its own marked span. */
const addToCartShowsPrice = computed(() => !soldOut.value && !isBackorder.value);
/**
 * The button's live availability marker: the sold-out state decides what it does (Notify me rather
 * than Add to cart), so a router can tell the baked state from the current one.
 */
const addToCartLive = computed(() =>
  product.value === null
    ? {}
    : liveStateAttributes({
        kind: 'product',
        id: product.value.productId,
        field: 'available',
        state: !soldOut.value,
      })
);

/** The site's own wishlist page (`/wishlist`, seeded from `pages/wishlist.page.json`) — the same destination the header's
 *  heart has, and the only place a saved list can be looked at. */
const WISHLIST_PATH = '/wishlist';
/** The site's own cart page, for the toast that offers it when no drawer is hosted. */
const CART_PATH = '/cart';
/**
 * Both toasts below hand `@eldrajs/ui`'s `Toast` a `{ label, href }` action, which it renders as a
 * plain `<a href>` — no router, so no `EldraRouterLink` to put the active locale's prefix on it.
 * These two are therefore prefixed here: a shopper saving a product on `/is-IS/products/x` must be
 * offered `/is-IS/wishlist`, not the English list. `path()` is the identity on a single-locale
 * site and in Storybook.
 */
const activeLocale = useEldraLocale();

const wishlisted = computed(() => (handle.value === null ? false : wishlist.has(handle.value)));
const wishlistLabel = computed(() => {
  const title = product.value?.title ?? '';
  return wishlisted.value
    ? t('product.removeFromWishlist', { title })
    : t('product.saveToWishlist', { title });
});
/**
 * Press the heart, and — either way — a sentence. The button's own `aria-pressed` flipping is the
 * whole of the feedback a sighted mouse user gets otherwise, and it is a 20px outline icon in the
 * corner of the buy box: the same "the button looks like it did nothing" problem the add-to-cart
 * toast above exists for.
 *
 * A save offers the one thing a shopper might want next — the list itself — the way `cart.added`
 * offers the cart. `/wishlist` is an ordinary link, not a drawer: there is no hosted wishlist
 * drawer, and the page is prerendered, so it is the same destination the header's heart has. A
 * removal offers nothing: the product just left the list, so there is nothing there to go and see,
 * and pressing the heart again is already the undo.
 *
 * One `id` for both, like every other toast in this block: a shopper who presses the heart twice
 * replaces the sentence in place instead of stacking two that contradict each other.
 */
function toggleWishlist(): void {
  if (handle.value === null) return;
  const saved = wishlist.toggle(handle.value, product.value?.productId);
  toast.show({
    id: WISHLIST_TOAST_ID,
    title: saved ? t('wishlist.saved') : t('wishlist.removed'),
    action: saved
      ? { label: t('wishlist.view'), href: activeLocale.path(WISHLIST_PATH) }
      : undefined,
  });
}

const addToCartEl = ref<HTMLElement | null>(null);
const addToCartTarget = ref<HTMLElement | null>(null);
/** `Button` is a component, so the sticky bar's observer needs the real element behind it — read
 *  from the wrapper this block owns rather than by reaching into the component's internals. */
watch(
  [addToCartEl, addToCartLabel],
  async () => {
    await nextTick();
    addToCartTarget.value = addToCartEl.value?.querySelector('button:not([hidden])') ?? null;
  },
  { immediate: true }
);

/**
 * Add to cart, and — either way — something the shopper can see. The button's own spinner stopping
 * is not feedback: it looks identical whether the line was added or the gateway refused it, which is
 * exactly how a 409 `CART_INSUFFICIENT_STOCK` became "Add to cart does nothing".
 *
 * **On success**, a toast — never the drawer. The design spec is explicit about this
 * (`01-core-components.md` → "Drawer": "a Toast (not the drawer) to confirm 'Added to cart' unless
 * the shopper asked to see the cart"), and the reason is the shopper's place on the page: they were
 * reading a product, they pressed one button, and a modal `<dialog>` over everything takes their
 * focus and their scroll position for a decision they did not ask to make. So the toast confirms it
 * and *offers* the cart: its action opens the hosted drawer when one is live (`drawerAvailable` — the
 * shopper asking to see the cart is exactly what the spec's exception is about), and is an ordinary
 * link to `/cart` when none is, which is the same destination the header's bag has in that state.
 *
 * **On failure**, one shared toast through `useStorefrontFeedback()` (the sentence comes from the
 * gateway's `errorId`, not from this block), plus the one reaction a page can usefully have: a
 * refusal for stock flips its own stock line to sold out.
 */
async function primaryAction(): Promise<void> {
  if (notSold.value) {
    if (notSoldAnywhere.value) return;
    // Already in the default (its product read failed): read the product again.
    if (inDefault.value) void productResult.refresh();
    else storefront.currency.chooseBase();
    return;
  }
  if (storefront.currency.pending.value) return;
  if (soldOut.value) {
    notifyOpen.value = true;
    return;
  }
  const buyable = product.value;
  // Both ids, because the backend resolves the pair (`app/storefront/cart.ts`'s `CartAddInput`). A
  // product read that answered no buyable variant has nothing to add — `mapProductDetails` leaves
  // `variantId` empty rather than inventing one from the product's own id.
  if (buyable === null || chosenVariantId.value === '') return;
  const cart = storefront.cart;
  const failure = await cart.add({
    productId: buyable.productId,
    variantId: chosenVariantId.value,
    quantity: quantity.value,
  });

  if (failure !== null) {
    if (isOutOfStock(failure)) refusedForStock.value = true;
    feedback.report(failure, { id: CART_ADD_TOAST_ID });
    return;
  }
  toast.show({
    id: CART_ADD_TOAST_ID,
    title: t('cart.added'),
    action: cart.drawerAvailable.value
      ? {
          label: t('cart.viewCart'),
          onActivate: () => {
            cart.drawerOpen.value = true;
          },
        }
      : { label: t('cart.viewCart'), href: activeLocale.path(CART_PATH) },
  });
}

/* ------------------------------------------------------------------------- */
/* Back-in-stock dialog                                                      */
/* ------------------------------------------------------------------------- */

const notifyOpen = ref(false);
/** The platform's refusal, under the address (the `Form`'s `apiErrors`). */
const notifyRefusal = ref<Record<string, string>>({});
const notifySubmitting = ref(false);
const notifySucceeded = ref(false);
/** A fresh, empty form each time the dialog is opened again: the form is re-keyed on close. */
const notifyRound = ref(0);
const notifyMessages = computed(() => ({
  required: t('product.notifyInvalid'),
  email: t('product.notifyInvalid'),
}));

watch(notifyOpen, (open) => {
  if (open) return;
  notifyRefusal.value = {};
  notifySucceeded.value = false;
  notifyRound.value += 1;
});

async function submitNotify(values: FormValues): Promise<void> {
  if (notifySubmitting.value) return;
  const email = String(values.email ?? '').trim();
  notifyRefusal.value = {};
  const variantId = chosenVariantId.value;
  if (variantId === '') return;
  notifySubmitting.value = true;
  const ack = await storefront.catalog.notifyBackInStock({ email, variantId });
  notifySubmitting.value = false;
  if (ack.ok) {
    notifySucceeded.value = true;
    return;
  }
  notifyRefusal.value = {
    email:
      ack.reason === 'unsupported' ? t('product.notifyUnsupported') : t('product.notifyInvalid'),
  };
}

/* ------------------------------------------------------------------------- */
/* Presentation                                                              */
/* ------------------------------------------------------------------------- */

/** 1rem top below 48rem block width, 1.5rem from it, 4rem bottom — the design's own steps, which
 *  `Section`'s symmetrical `spacing` presets do not carry, so the block sets its own halves. */
const SECTION_SPACING = 'pt-4 @tablet:pt-6 pb-16';

/** Two columns from 60rem of the block's width (the design's 960px edge, so a tablet gets the
 *  stacked page): the mosaic a little wider than the buy panel. */
const LAYOUT_CLASS =
  'grid grid-cols-1 gap-8 @min-[60rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] ' +
  '@min-[60rem]:items-start @min-[60rem]:gap-14';

/** The title: the serif at 2.25rem, 2.5rem from 48rem. */
const TITLE_CLASS =
  'font-heading text-[2.25rem] leading-[1.08] font-medium tracking-[-0.015em] text-balance ' +
  '@tablet:text-[2.5rem]';

/** A pill-shaped stepper at the Add to cart button's own 3.25rem height. */
const quantityStepperClasses = {
  decrease: 'h-13 w-11 aspect-auto',
  increase: 'h-13 w-11 aspect-auto',
  input: 'h-13 w-9',
};
const QUANTITY_STEPPER_CLASS = '[--eldra-stepper-radius:var(--eldra-radius-full)]';

/**
 * Option pills. The package's colour swatch is a bare disc with its name kept for assistive
 * technology only; here each colour reads as a pill — disc and name — the way the size pills read,
 * so a shopper never has to guess a colour from a 2.75rem dot. All of it through `classes`: the
 * swatch's own name is un-hidden (`not-sr-only`), the drawn radio grows to fit it, and the resting
 * ring is a 1px `border-strong` line that becomes the package's own 2px `text` ring when checked
 * (the padding steps by the same 1px, so the pill never changes size).
 */
const SWATCH_PILL_CLASSES = {
  radio:
    'size-auto h-11 justify-start gap-2 ps-[calc(0.5rem-1px)] pe-[calc(1rem-1px)] ' +
    'not-has-checked:[--eldra-variant-swatch-ring-width:1px] not-has-checked:border-border-strong ' +
    'not-has-checked:ps-2 not-has-checked:pe-4',
  swatch: 'size-7 shrink-0',
  // The sold-out stroke crosses the disc only, never the name beside it.
  soldOutLine: 'inset-auto start-2 top-1/2 size-7 -translate-y-1/2',
  // Regular at rest, semibold once chosen — the design's own weight step for the checked pill.
  label:
    'not-sr-only text-[0.9375rem] font-normal whitespace-nowrap [:has(>input:checked)>&]:font-semibold',
};
const PILL_CLASSES = { radio: 'rounded-full min-h-11 px-5' };

/** Which accordion rows are open: the first one, as the design opens Details. */
const openSections = ref<boolean[]>([true]);

const detailsRoot = ref<HTMLElement | null>(null);
useRichTextScrollRegions(detailsRoot, (caption) => caption ?? t('product.tabsLabel'));
</script>

<template>
  <Section
    v-if="product"
    spacing="none"
    :labelled-by="titleId"
    :aria-busy="refreshing ? 'true' : undefined"
    :class="SECTION_SPACING"
  >
    <Container width="wide">
      <div :class="LAYOUT_CLASS">
        <!-- Gallery first in the DOM in both variants; only the order utilities mirror. -->
        <Gallery
          :class="galleryRight ? '@min-[60rem]:order-2' : '@min-[60rem]:order-1'"
          :images="product.images"
          :title="product.title"
          :on-sale="onSale"
          :sale-live="savingSale"
        />

        <!-- The buy panel stays in view beside a tall mosaic from 60rem. -->
        <div
          role="group"
          :aria-label="t('product.information')"
          class="flex flex-col gap-5 @min-[60rem]:sticky @min-[60rem]:top-[calc(1.5rem_+_var(--eldra-header-height,0px))]"
          :class="galleryRight ? '@min-[60rem]:order-1' : '@min-[60rem]:order-2'"
        >
          <!--
            One label, not a trail, and deliberately not a `<nav>`: a second landmark named
            "Breadcrumb" beside the `breadcrumbs` block's own is the duplication this used to
            ship (see `categoryLeaf`). It stays a link because the destination is useful — the
            catalogue filtered by that category — and `p` rather than a bare `Link` so the line
            keeps its own type size whatever the link's tone does.
          -->
          <p v-if="showCategory && categoryLeaf !== null" class="-mb-3 text-[0.875rem]">
            <Link :href="categoryLeaf.href" :as="EldraRouterLink" tone="muted">
              {{ categoryLeaf.label }}
            </Link>
          </p>

          <!-- The maker, muted and underlined, set tight above the title (the title's own
               negative top margin in the design, here the line's). -->
          <p v-if="maker !== null" class="-mb-3 text-[0.875rem]" data-product-maker>
            <Link :href="maker.href" :as="EldraRouterLink" tone="muted" class="underline">
              {{ maker.label }}
            </Link>
          </p>

          <h1 :id="titleId" :class="TITLE_CLASS">{{ product.title }}</h1>

          <div class="flex flex-col gap-2">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-2">
              <p
                v-if="rendersNotSold"
                class="text-text"
                data-eldra-not-sold
                v-bind="notSoldNoticeLive"
                :hidden="soldMarked && !notSold"
              >
                {{ t('currency.notSoldInLong', { currency: shopperCurrency }) }}
              </p>
              <Price
                v-if="rendersSold"
                v-bind="soldTrueLive"
                :hidden="soldMarked && notSold"
                :amount="money.minor(shownPrice!.amount, shownPrice!.currency)"
                :compare-at="
                  shownPrice!.compareAt == null
                    ? null
                    : money.minor(shownPrice!.compareAt, shownPrice!.currency)
                "
                :list-price="
                  shownPrice!.listPrice == null
                    ? null
                    : money.minor(shownPrice!.listPrice, shownPrice!.currency)
                "
                :currency="shownPrice!.currency"
                :revalidating="priceRevalidating"
                :classes="{ current: 'text-[1.5rem] font-semibold' }"
                :live-id="product.productId"
              />
              <Badge
                v-if="(saving || savingMarked) && rendersSold"
                variant="sale"
                v-bind="{ ...savingSale, ...soldTrueLive }"
                :hidden="soldMarked && notSold"
                :class="savingMarked ? 'data-[eldra-on-sale=false]:hidden' : ''"
              >
                <I18nT keypath="product.saving" scope="global"
                  ><template #amount
                    ><span v-bind="savingLive">{{ saving ?? '' }}</span></template
                  ></I18nT
                >
              </Badge>
              <span class="text-muted text-[0.875rem]">{{ t('product.taxNote') }}</span>
            </div>
            <Rating
              v-if="showRating && rating"
              :value="rating.value"
              :count="rating.count"
              href="#reviews"
              :as="EldraRouterLink"
            />
          </div>

          <p v-if="product.description" class="text-muted">{{ product.description }}</p>

          <Form
            ref="buyForm"
            :initial-values="buyStart"
            :summary="false"
            :classes="{ fields: 'flex flex-col gap-5' }"
            @submit="primaryAction"
          >
            <!--
              Spec Layout, Pickers: the size-guide link sits "at the far end" of the legend row.
              `VariantPicker` draws its own legend and has no slot beside it, so the link is a
              sibling in a two-column row aligned to the fieldset's top edge — `items-start`, not
              `items-baseline`: a `<legend>`'s line box is rendered specially and does not give the
              fieldset a first baseline, so baseline alignment drops the link down to the options
              row instead of the legend's.
            -->
            <!--
              `data-option-kind` (and `data-option-metadata` for a `custom` option) is how a theme
              branches on the merchant's display choice without forking this block: the kind decides
              the control through `option.type` already (`color` → swatches, everything else →
              pills), and a customer who wants their one named option rendered its own way has a
              stable hook for it that is not the option's label — see `docs/starter-kit.md`. The
              attributes are on the row rather than the picker so a replacement control inside it is
              covered too.
            -->
            <div
              v-for="(option, optionIndex) in options"
              :key="option.name"
              class="grid grid-cols-[1fr_auto] items-start gap-x-4"
              :data-option-kind="option.kind"
              :data-option-metadata="option.metadata"
            >
              <FieldVariantPicker
                :path="optionPath(optionIndex)"
                :name="`${option.name}-${instanceId}`"
                :legend="option.label"
                :type="option.type"
                :options="option.values"
                :classes="option.type === 'swatches' ? SWATCH_PILL_CLASSES : PILL_CLASSES"
                @update:model-value="chooseValue(option, $event)"
              />
              <Link
                v-if="optionIndex === sizeGuideOptionIndex && sizeGuideHref"
                :href="sizeGuideHref"
                :as="sizeGuideAs"
                tone="muted"
                class="justify-self-end text-[0.875rem]"
              >
                {{ sizeGuideLabel }}
              </Link>
            </div>

            <!-- Always mounted, so a variant change is announced rather than appearing silently. -->
            <p role="status" aria-live="polite">
              <StockBadge
                :level="stockLine.level"
                :message="t(stockLine.key, stockLine.params ?? {})"
                :revalidating="stockRevalidating"
                :class="stockClass"
                :classes="STOCK_CLASSES"
                :live-id="chosenVariantId"
                live-kind="variant"
              />
              <span v-if="stockNote" class="text-muted mt-1 block pl-[1.625rem] text-[0.875rem]">{{
                stockNote
              }}</span>
            </p>

            <!-- Stepper, the heart and Add to cart on one row, the button taking what is left. It
                 wraps onto a line of its own only when its label no longer fits beside the other
                 two (`min-w-max`), at any width rather than below a fixed breakpoint, and the
                 heart stays beside the stepper. The DOM is in the same order, so a keyboard walks
                 it as it reads. -->
            <div data-eldra-product-actions class="flex flex-wrap items-center gap-3">
              <FieldWrapper
                v-if="showQuantity && !soldOut && rendersSold"
                v-bind="soldTrueLive"
                :hidden="soldMarked && notSold"
                :label="t('product.quantity')"
                class="shrink-0"
                :classes="{ label: 'sr-only' }"
              >
                <FieldQuantityStepper
                  name="quantity"
                  :max="stockLine.max"
                  :class="QUANTITY_STEPPER_CLASS"
                  :classes="quantityStepperClasses"
                  @update:model-value="chooseQuantity"
                />
              </FieldWrapper>
              <Button
                v-if="showWishlist"
                type="button"
                icon-only
                variant="outline"
                size="lg"
                class="shrink-0 rounded-full"
                :pressed="wishlisted"
                :label="wishlistLabel"
                @click="toggleWishlist"
              >
                <template #leadingIcon>
                  <EldraIcon name="heart" size="md" />
                </template>
              </Button>
              <div ref="addToCartEl" class="min-w-max flex-1">
                <!-- Add to cart, and "Shop in …" for a product not sold in the shopper's
                     currency: both rendered when the page is marked for a router (`soldMarked`),
                     the one that does not apply hidden. -->
                <Button
                  v-if="rendersSold"
                  type="submit"
                  variant="primary"
                  size="lg"
                  block
                  class="rounded-full"
                  :loading="cartBusy"
                  :label="soldLabel"
                  v-bind="{ ...addToCartLive, ...soldTrueLive }"
                  :hidden="soldMarked && notSold"
                >
                  <template v-if="soldOut" #leadingIcon>
                    <EldraIcon name="mail" size="md" />
                  </template>
                  <!-- One wrapping span, so the label stays one inline run inside the button. -->
                  <I18nT
                    v-if="addToCartShowsPrice"
                    keypath="product.addToCart"
                    tag="span"
                    scope="global"
                    ><template #price
                      ><span v-bind="formattedPriceLive">{{ formattedPrice }}</span></template
                    ></I18nT
                  >
                  <template v-else>{{ soldLabel }}</template>
                </Button>
                <Button
                  v-if="rendersNotSold"
                  type="submit"
                  variant="primary"
                  size="lg"
                  block
                  class="rounded-full"
                  :loading="cartBusy"
                  :disabled="notSoldAnywhere"
                  :label="notSoldLabel"
                  v-bind="soldLive(false)"
                  :hidden="soldMarked && !notSold"
                  >{{ notSoldLabel }}</Button
                >
              </div>
            </div>
            <p v-if="cartWillSwitch" class="text-muted text-body-sm -mt-2">
              {{ t('currency.cartWillSwitch', { currency: defaultCurrency }) }}
            </p>
          </Form>

          <ul
            v-if="perks.length > 0"
            role="list"
            class="border-border divide-border divide-y rounded-lg border"
          >
            <li
              v-for="(perk, index) in perks"
              :key="index"
              class="flex items-start gap-3 px-4 py-3.5 text-[0.9375rem]"
            >
              <EldraIcon
                v-if="perk.icon"
                :name="perk.icon"
                size="md"
                class="text-primary mt-0.5 shrink-0"
              />
              <p class="min-w-0">
                <b class="font-semibold">{{ perk.title }}</b
                >{{ perk.text ? ` ${perk.text}` : '' }}
              </p>
            </li>
          </ul>

          <!-- The details as an accordion, Details open: each row a native disclosure, so the
               keyboard and assistive technology get the browser's own behaviour. -->
          <div v-if="tabs.length > 0" ref="detailsRoot" class="border-border border-t">
            <Accordion>
              <AccordionItem
                v-for="(tab, index) in tabs"
                :key="index"
                v-model="openSections[index]"
                :title="tab.label!"
                :heading-level="2"
                :classes="{
                  summary: 'min-h-13 px-0 py-0',
                  title: 'text-body font-semibold font-body',
                  chevron: 'size-4',
                  panel: 'px-0 pb-5 text-muted',
                }"
              >
                <!-- Label/value facts as a two-column definition list: the term in `text`,
                     semibold, the value muted beside it. -->
                <dl
                  v-if="tabSpecs(tab) !== null"
                  class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5"
                >
                  <template v-for="(spec, specIndex) in tabSpecs(tab)" :key="specIndex">
                    <dt class="text-text font-semibold">{{ spec.label }}</dt>
                    <dd>{{ spec.value }}</dd>
                  </template>
                </dl>
                <!-- Under this row's own `h2`, so the body's headings start at `h3`. -->
                <EldraRichText
                  v-else
                  class="prose-eldra [&>*+*]:mt-3"
                  :entry-id="entryId"
                  :field="`tabs.${index}.body`"
                  api-id="product-detail"
                  :doc="tab.body"
                  :min-heading-level="3"
                />
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </div>

      <StickyBuyBar
        v-if="stickyBarEnabled && !notSold"
        :target="addToCartTarget"
        :title="product.title"
        :meta="
          variantLabel
            ? t('product.quickAddMeta', { variant: variantLabel, price: formattedPrice })
            : formattedPrice
        "
        :action-label="addToCartLabel"
        :image="product.images[0] ?? null"
        :pending="cartBusy"
        @add="primaryAction"
      />

      <Dialog v-model="notifyOpen" :title="t('product.notifyTitle')" size="sm">
        <!-- Mounted before the sign-up is sent, and empty until there is something to say, so the
             confirmation is announced when it lands rather than appearing silently (4.1.3). -->
        <div role="status">
          <p v-if="notifySucceeded" class="text-text">{{ t('product.notifySuccess') }}</p>
        </div>
        <Form
          v-if="!notifySucceeded"
          :key="notifyRound"
          :submitting="notifySubmitting"
          :summary="false"
          :api-errors="notifyRefusal"
          @submit="submitNotify"
        >
          <template #default="{ errors }">
            <FieldWrapper
              :required-mark="false"
              :label="t('product.notifyEmail')"
              :error="errors.email"
            >
              <FieldInput
                type="email"
                name="email"
                autocomplete="email"
                :rules="EMAIL_RULES"
                :rule-messages="notifyMessages"
                autofocus
              />
            </FieldWrapper>
          </template>
          <template #actions>
            <Button type="submit" variant="primary" :label="t('product.notifySubmit')">
              {{ t('product.notifySubmit') }}
            </Button>
          </template>
        </Form>
      </Dialog>
    </Container>
  </Section>

  <Section v-else-if="showStatus" spacing="none" :class="SECTION_SPACING">
    <Container width="wide">
      <p role="status" class="text-muted">
        {{ productResult.error.value ? t('storefront.error') : t('storefront.loading') }}
      </p>
    </Container>
  </Section>

  <!-- The read answered, and the answer was "there is no such product". Said plainly, before the
       editor hint below, because on a live page this is what a visitor who followed an old link
       sees and the hint is not for them. -->
  <Section v-else-if="notFound" spacing="none" :class="SECTION_SPACING">
    <Container width="wide">
      <p role="status" class="text-muted">{{ t('storefront.notFound') }}</p>
    </Container>
  </Section>

  <EditorPlaceholder
    v-else-if="editing"
    :label="t('product.hintLabel')"
    :help="t('product.hintHelp')"
  />
</template>
