<script setup lang="ts">
import { computed, normalizeClass } from 'vue';
import { useHeadingTag } from '../../composables/useHeadingTag';
import { useMessages } from '../../composables/useMessages';
import Image from '../image/Image.vue';
import {
  currencyTextAttributes,
  liveSaleAttributes,
  livePercentOffAttributes,
  liveSoldAttributes,
  liveStateAttributes,
  percentOffText,
} from '@eldrajs/sdk/live';
import Price from '../price/Price.vue';
import Rating from '../rating/Rating.vue';
import Badge from '../badge/Badge.vue';
import StockBadge from '../badge/StockBadge.vue';
import Button from '../button/Button.vue';
import Skeleton from '../skeleton/Skeleton.vue';
import VisuallyHidden from '../visually-hidden/VisuallyHidden.vue';
import { CARD_FOCUS_PROXY, STRETCHED_LINK, STRETCHED_LINK_OUTLINE } from '../card/stretchedLink';
import type { ProductCardProduct, ProductCardProps } from './types';
import { useEldraScope } from '../../composables/useEldraScope';

const eldra = useEldraScope();

const props = withDefaults(defineProps<ProductCardProps>(), {
  showVendor: false,
  vendorPlacement: 'above',
  maxSwatches: 3,
  saleBadgeLabel: undefined,
  quickAddLabel: undefined,
  quickAddName: undefined,
  quickAddIcon: undefined,
  showRating: true,
  showSwatches: true,
  quickAdd: true,
  ratio: '4x5',
  headingLevel: 3,
  loading: false,
  revalidating: false,
  announce: true,
  currency: undefined,
  locale: undefined,
  currencies: undefined,
  shopperCurrency: undefined,
  linkAs: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  /** Spec "Product card" → Events: "`quickAdd`: fires with the product when the quick-add button
   * is activated. The result is announced by the cart Toast (`role="status"`)." — announcing the
   * outcome is the caller's own responsibility (this package's Toast lands in a later task). */
  quickAdd: [product: ProductCardProduct];
}>();

const messages = useMessages();

/** Spec "Product card" → Variants, "Sold out" row. Drives the media opacity, the badge-stack
 * outline "Sold out" badge, and the quick-add area's disabled state. */
const isSoldOut = computed(() => props.product.available === false);

/** Live value markers (`ProductCardProduct.liveId`): the sold-out state is the whole card's —
 *  media, badge and quick add — so it is marked on the root. */
const liveAvailable = computed(() =>
  props.product.liveId
    ? liveStateAttributes({
        kind: 'product',
        id: props.product.liveId,
        field: 'available',
        state: !isSoldOut.value,
      })
    : {}
);
const notSoldIn = computed(() => props.product.notSoldIn || null);

/**
 * The caller's own sale/new decision (spec anatomy part 2), per `ProductCardProduct.badge`'s own
 * comment: the spec's "derived automatically ... when tagged `new`" needs a tag vocabulary this
 * component's type does not carry, so the badge's *presence* is trusted from the caller rather
 * than re-derived from `price`/tags. Suppressed while sold out — `Badge`'s own acceptance
 * criterion ("a third badge is never rendered") and the spec's own sold-out row, which names only
 * the outline "Sold out" badge.
 */
const badgeKind = computed(() => (isSoldOut.value ? null : (props.product.badge?.variant ?? null)));

/**
 * The sale badge's own percentage text (spec "Product card" → Behaviour: "badge reads the
 * rounded percentage, '−20%'"), derived from `price` regardless of what `badgeKind` itself came
 * from — the same `compareAt > amount` rule `Price`'s own `isSale` uses, so the two never
 * disagree about whether there is a discount to report. `0` when there is none, in which case the
 * template renders no sale badge at all (`badgeKind === 'sale' && discountPercent > 0`) rather
 * than a fabricated "−0%" for a caller who passed `badge: { variant: 'sale' }` with no (or an
 * equal/lower) `compareAt`.
 */
const discountPercent = computed(() => {
  const { amount, compareAt, listPrice } = props.product.price;
  // A signed-in customer's own price is never a sale (`Price`'s `listPrice`, WS-2066): no badge.
  if (listPrice != null && listPrice > amount) return 0;
  if (compareAt == null || compareAt <= amount) return 0;
  return Math.round(((compareAt - amount) / compareAt) * 100);
});

/**
 * **One markup on and off sale** (WS-1943, `@eldrajs/sdk/live`): a site router may write the page
 * in another currency than it was built in, where the product's sale is another. So with a
 * `liveId`, a `sale` (or `new`) decision renders the sale badge whatever the build's prices say,
 * marked `data-eldra-sale` and hidden by `data-eldra-on-sale="false"`, the router rewriting that
 * attribute; its percentage sits on the badge's label alone, marked `data-eldra-percent-off`, which
 * the router writes on a sale. A `new` badge carries the same sale marker and hides on a sale, so a
 * sale outranks it in every currency, as `toProductCard`-style callers decide it in one. The
 * field is `Price`'s own, so the badge and the struck-through price never disagree.
 */
const saleField = computed(() => (props.product.price.from ? 'minPrice' : 'price'));
const saleLive = computed(() =>
  props.product.liveId && (badgeKind.value === 'sale' || badgeKind.value === 'new')
    ? liveSaleAttributes({
        kind: 'product',
        id: props.product.liveId,
        field: saleField.value,
        onSale: discountPercent.value > 0,
      })
    : {}
);
const stableSale = computed(() => Object.keys(saleLive.value).length > 0);
const percentOffLive = computed(() =>
  stableSale.value && !props.saleBadgeLabel && props.product.liveId
    ? livePercentOffAttributes({
        kind: 'product',
        id: props.product.liveId,
        field: saleField.value,
      })
    : null
);
/** The percentage badge's text: empty off a sale, where it is hidden and a router writes it. */
const percentText = computed(() =>
  discountPercent.value > 0 ? percentOffText(discountPercent.value) : ''
);
const saleBadgeClass = computed(() => [
  stableSale.value ? 'eldra:data-[eldra-on-sale=false]:hidden' : '',
  props.classes?.saleBadge,
]);
const newBadgeClass = computed(() => [
  stableSale.value ? 'eldra:data-[eldra-on-sale=true]:hidden' : '',
  props.classes?.newBadge,
]);
const showSaleBadge = computed(() =>
  stableSale.value ? true : badgeKind.value === 'sale' && discountPercent.value > 0
);

/**
 * **One markup whether or not the product is sold in the page's currency** (WS-1943): with a
 * `liveId` and more than one selling currency (`currencies`), the price and the "Not available in
 * …" line, quick add and its disabled stand-in, are all rendered, each marked `data-eldra-sold`
 * (`true`: shown when sold, `false`: when not) and the one that does not apply `hidden`. The line
 * holds its text in every currency (`data-eldra-by-currency`). A router writing the page in
 * another currency flips `hidden` and the text, and the app hydrating in that currency renders the
 * same. A sold-out product keeps its one "Sold out" button.
 */
const soldIn = computed(() => notSoldIn.value === null);
const stableSold = computed(
  () =>
    Boolean(props.product.liveId) &&
    (props.currencies?.length ?? 0) > 1 &&
    Object.keys(soldLive(true)).length > 0
);
function soldLive(when: boolean): Record<string, string> {
  return props.product.liveId
    ? liveSoldAttributes({ kind: 'product', id: props.product.liveId, when })
    : {};
}
const soldTrueLive = computed(() => (stableSold.value ? soldLive(true) : {}));
const notSoldTexts = computed(() =>
  stableSold.value
    ? currencyTextAttributes(
        Object.fromEntries(
          (props.currencies ?? []).map((code) => [code, messages.value.notSoldInCurrency(code)])
        )
      )
    : {}
);
const notSoldLive = computed(() =>
  stableSold.value ? { ...soldLive(false), ...notSoldTexts.value } : {}
);
/** The currency the line names: the one it is not sold in, else (hidden) the page's. */
const notSoldText = computed(() =>
  messages.value.notSoldInCurrency(notSoldIn.value ?? props.shopperCurrency ?? props.currency ?? '')
);
const showNotSoldLine = computed(() => stableSold.value || !soldIn.value);
const showPrice = computed(() => stableSold.value || soldIn.value);
const showQuickAddButton = computed(
  () => props.quickAdd && !isSoldOut.value && (stableSold.value || soldIn.value)
);
/** The disabled stand-in's sold marker; its text carries the per-currency texts. */
const notSoldButtonLive = computed(() => (stableSold.value ? soldLive(false) : {}));
const showUnavailableButton = computed(
  () => props.quickAdd && (isSoldOut.value || stableSold.value || !soldIn.value)
);
/** The stand-in says "Sold out": a sold-out product in one markup for every currency, or one sold here. */
const unavailableSoldOut = computed(() => isSoldOut.value && (stableSold.value || soldIn.value));

/** `Rating` is hidden whenever the product has none to show, regardless of `showRating` (spec:
 * "Hide when the store has no reviews at all"). */
const showRatingResolved = computed(() => props.showRating && props.product.rating != null);
const ratingValue = computed(() => props.product.rating?.value ?? 0);
const ratingCount = computed(() => props.product.rating?.count ?? 0);

/**
 * An additional stock status line beyond the spec's own 8-part anatomy, which draws no row for
 * `ProductCardProduct.stock` at all. It exists so that field — and the `StockBadge` half of this
 * component's own "Composes ... Badge/StockBadge ..." contract — has a real use beyond the
 * sold-out badge (which is a plain `Badge`, not `StockBadge` — see that computed's own comment): a
 * caller with a more granular signal than plain `available` (low stock, a pre-order date) renders
 * it as its own line above the quick-add control, in the same place a "Only 3 left" line sits on
 * most storefront cards. Suppressed while sold out, where the disabled quick-add button already
 * carries the same "unavailable" meaning and a second line would repeat it.
 */
const showStockLine = computed(
  () => props.product.stock != null && !isSoldOut.value && (stableSold.value || soldIn.value)
);
const stockLevel = computed(() => props.product.stock ?? 'in');

const facts = computed(() => (props.product.facts ?? []).filter((fact) => fact.trim() !== ''));
const factsClass = computed(() => [
  'eldra:m-0 eldra:flex eldra:list-none eldra:flex-wrap eldra:gap-x-3 eldra:gap-y-1 eldra:p-0',
  'eldra:text-caption eldra:text-muted',
  props.classes?.facts,
]);

const swatches = computed(() => props.product.colours ?? []);
const showSwatchesResolved = computed(() => props.showSwatches && swatches.value.length > 0);
/** Spec "Product card" → Anatomy, part 7: "up to three dots + '+N'" — three by default;
 * `maxSwatches` raises (or lowers) the cap for a theme that draws a longer plain row. */
const swatchCap = computed(() => Math.max(1, Math.floor(props.maxSwatches)));
const visibleSwatches = computed(() => swatches.value.slice(0, swatchCap.value));
const overflowCount = computed(() => Math.max(0, swatches.value.length - swatchCap.value));

/** `linkAs` follows `Link`/`Rating`'s own `as` contract: a string tag still takes `href`, a
 * component takes the destination as `to`. Named `linkAs`, not `as`: this card's own root is a
 * fixed `<article>`/`<div>` (loading), so `as` would be ambiguous with `Badge`/`Container`/
 * `Section`'s `as`, which picks the root tag itself — see this package's README "as vs linkAs"
 * note. */
const isComponentAs = computed(
  () => props.linkAs !== undefined && typeof props.linkAs !== 'string'
);
const linkAttrs = computed(() =>
  isComponentAs.value ? { to: props.product.url } : { href: props.product.url }
);
const headingTag = useHeadingTag(() => props.headingLevel);

/**
 * The quick-add button's full accessible name (spec "Product card" → Accessibility: "Quick add
 * names the product: 'Quick add' + hidden ' Merino crew sweater'"), applied as the rendered
 * `<Button>`'s `aria-label` below rather than assembled from visible + visually-hidden content.
 *
 * `Button` only turns its own `label` prop into `aria-label` for `iconOnly`/`loading` buttons
 * (see `Button.vue`), so a plain `aria-label` attribute passed here falls through as an ordinary
 * (non-`class`/`style`) attribute — and Vue's fallthrough-attribute merge applies *after* the
 * component's own template bindings, so it replaces `Button`'s own `:aria-label="ariaLabel"`
 * (`undefined` for a plain outline button) outright. Confirmed empirically against this exact
 * component before relying on it. This is also why the name is a whole-sentence function message
 * rather than the visible `quickAddLabel` plus a raw title glued on: `is-IS`'s own translation
 * puts the product name in the *middle* of the sentence ("Setja {title} í körfu"), which content
 * splicing (visible text + a trailing hidden run) cannot express for every locale, only English's
 * own word order.
 */
const quickAddName = computed(
  () => props.quickAddName ?? messages.value.quickAdd(props.product.title)
);
/** The visible text: `quickAddLabel` when the caller words it its own way ("Add"). */
const quickAddText = computed(() => props.quickAddLabel ?? messages.value.quickAddLabel);
/** `Button`'s own `label` part, so a theme can hide the visible word (an icon-only round button on
 * phones) while the `aria-label` above keeps naming the product. */
const quickAddButtonClasses = computed(() =>
  props.classes?.quickAddLabel ? { label: props.classes.quickAddLabel } : undefined
);

function onQuickAdd(): void {
  emit('quickAdd', props.product);
}

/**
 * Spec "Product card" → Sizes, Card row: "fills its grid column; minimum 14rem recommended."
 * `CARD_FOCUS_PROXY` (`group relative rounded-lg eldra-focus eldra-focus-proxy`, shared with
 * `ContentCard`/`FeatureCard` via `card/stretchedLink.ts` rather than redeclared here) gives the
 * proxy focus ring's outline/box-shadow the same corner radius as the media frame below (spec
 * "Product card" → Accessibility, 2.4.7: "the ring is drawn around the whole card ... because the
 * link's own outline would only wrap the title"; Acceptance: "with `radius-lg` corners"). `group`
 * is read by the media's own hover-zoom below — plain `:hover` on this element already fires
 * whenever the pointer is over ANY descendant, including the title link's card-covering `::after`
 * (see `linkClass`), so no `:has()`/`group-has-*` trick is needed.
 */
const rootClass = [CARD_FOCUS_PROXY, 'eldra:flex eldra:h-full eldra:min-w-56 eldra:flex-col'];

/** The media's own positioning context for the absolutely placed badge stack (spec "Product
 * card" → Sizes, "Badge stack" row). */
const mediaClass = computed(() => ['eldra:relative', props.classes?.media]);

/**
 * `Image`'s own `media` part (the `<img>`/`<video>`, not `Image`'s root) — passed through
 * `Image`'s `classes` prop rather than a bare `class` attribute on `<Image>`, because `Image.vue`
 * puts a bare `class` on its own *root*, not the media element, which would scale the whole frame (and its rounded corners) on hover instead of
 * the picture inside it. Spec "Product card" → Behaviour & motion: "Image zoom on hover: transform
 * over `duration-base`, `ease-out`, scaling from the image's focal point" — from the image's
 * *centre* here, not a per-image focal point: `ProductCardProduct` carries no focal data for the
 * card to read (see the README's Deviations entry). "Removed with reduced motion (instant)":
 * `motion-reduce:transition-none` removes the animation, the scale itself still applies instantly.
 * The zoom is `transform`, not Tailwind's `scale-*` (the separate `scale` property): the two properties
 * multiply, so a theme's own `transform` zoom would add to it, and its `transition: transform` would
 * leave `scale` to jump. A theme that wants another zoom, or none, sets `transform` on the image.
 * Sold out (spec States, "Sold out" row: "image at 60% opacity") composes alongside it.
 */
const imageMediaClass = computed(() =>
  normalizeClass([
    'eldra:transition-transform eldra:duration-base eldra:ease-out eldra:group-hover:[transform:scale(1.03)] eldra:motion-reduce:transition-none',
    isSoldOut.value && 'eldra:opacity-60',
  ])
);

/**
 * Spec "Product card" → Sizes, "Badge stack" row: "top and left 0.75rem, gap 0.25rem, wraps."
 * `z-10` keeps it above the media (and, incidentally, above the title link's stretched `::after`,
 * though badges are never inside its box in normal flow anyway).
 */
const badgesClass = computed(() => [
  'eldra:absolute eldra:left-3 eldra:top-3 eldra:z-10 eldra:flex eldra:flex-wrap eldra:gap-1',
  props.classes?.badges,
]);

/**
 * Spec "Product card" → Behaviour: "Body (3–7) grows to fill the card so every card in a row
 * aligns its quick-add button." `flex-1` is what makes that true once the card's own root is
 * stretched to a row's tallest sibling (a CSS grid with `items-stretch`, the default). Gap
 * (spec "Product card" → Sizes, "Body gap" row: "0.25rem").
 */
const bodyClass = computed(() => [
  'eldra:mt-3 eldra:flex eldra:flex-1 eldra:flex-col eldra:gap-1',
  props.classes?.body,
]);

const vendorClass = computed(() => ['eldra:text-caption eldra:text-muted', props.classes?.vendor]);
/** Where the vendor line sits: above the title (the spec's anatomy, the default) or after the
 * price — a maker line under the name. In DOM order either way, so reading order follows what is
 * seen. */
const vendorAbove = computed(() => props.vendorPlacement !== 'below');
const showVendorLine = computed(() => props.showVendor && Boolean(props.product.vendor));

/** Spec "Product card" → Sizes, "Title" row: "1rem, line-height 1.4, weight 600, clamp 2 lines" —
 * exactly `text-card-title` (`tailwind.css`), reused rather than a near-duplicate utility. */
const titleClass = computed(() => [
  'eldra:text-card-title eldra:text-text eldra:line-clamp-2',
  props.classes?.title,
]);

/**
 * The stretched link (spec "Product card" → Anatomy, part 4; → Accessibility, 2.4.7). `after:` is
 * `position: absolute; inset: 0` with no `position: relative` of its own, so it anchors to the
 * nearest *positioned* ancestor — `root` above — covering the whole card rather than only this
 * `<a>`'s own text box; giving this element `relative` too would break that by anchoring the
 * pseudo-element to itself instead. Underlined at rest, thickening on hover — text-only in both
 * states (the pseudo-element carries no content of its own) — a Deviation, operator direction
 * 2026-09-26 (README Deviations entry): the spec's own States row reads "title underlined 1px" on
 * hover only, but "all link elements" get the rest-state underline now, even a stretched card
 * title, even though the *hit area* the hover reads from is the whole card.
 * `outline-none`, not `Rating.vue`'s `outline-hidden`, suppresses the native focus ring here: the
 * visible one is `root`'s proxy ring above, and `outline-hidden` stays visible under forced
 * colours by design (`Rating`'s linked variant wants exactly that, on its own, not part of a
 * stretched-card root) — keeping it here would draw a second ring hugging the title text beside
 * `eldra-focus-proxy`'s own card-wide one, which the spec's own acceptance criteria rule out ("the
 * link shows no separate ring"). `STRETCHED_LINK`/`STRETCHED_LINK_OUTLINE` are the same two
 * constants `ContentCard`/`FeatureCard` consume from `card/stretchedLink.ts`, not a hand-rolled
 * copy of them.
 */
const linkClass = computed(() => [
  'eldra:text-text eldra:underline eldra:decoration-1 eldra:decoration-current/55 eldra:underline-offset-[0.2em]',
  'eldra:hover:decoration-2 eldra:hover:decoration-current eldra:eldra-transition-colors',
  STRETCHED_LINK,
  STRETCHED_LINK_OUTLINE,
  props.classes?.link,
]);

/**
 * `price`/`rating`/`stockLine` each wrap their composed child in a `<div data-part="…">` — the
 * same convention `mediaClass` already uses for `Image` above — rather than passing `data-part`/
 * `class` straight through as fallthrough attributes on `<Price>`/`<Rating>`/`<StockBadge>`. Vue
 * applies fallthrough attrs *after* a child's own template bindings, so a bare `data-part="price"`
 * on `<Price>` would replace, not supplement, `Price`'s own `data-part="root"` on that same
 * element — losing the ability to select `[data-part="price"] [data-part="root"]` — while `class`
 * would still merge fine (Vue always merges `class`/`style` specially). The wrapper keeps both:
 * the parent's own part name on the wrapper, the child's full part tree intact inside it.
 */
const priceClass = computed(() => props.classes?.price);
const notSoldClass = computed(() => [
  'eldra:text-body-sm eldra:text-muted',
  props.classes?.notSold,
]);
const ratingClass = computed(() => props.classes?.rating);
const stockLineClass = computed(() => props.classes?.stockLine);

const swatchesClass = computed(() => [
  'eldra:flex eldra:items-center eldra:gap-1.5',
  props.classes?.swatches,
]);

/** Spec "Product card" → Sizes, "Colour dots" row: "0.875rem circles ... a 1px inset hairline
 * (`text` at 25% strength) so pale colours stay visible" (Accessibility, 1.4.11). A real border,
 * not a `box-shadow`, for the same forced-colours reason `VariantPicker`'s own swatch edge is a
 * real border rather than a shadow. The one per-item colour the spec allows (`swatch`, from
 * product data) is set as an inline style by the template, never a class. */
const swatchClass = computed(() => [
  'eldra:size-3.5 eldra:shrink-0 eldra:rounded-full eldra:border eldra:border-text/25',
  props.classes?.swatch,
]);

/** Spec "Product card" → Sizes, "Colour dots" row: "'+N' (0.8125rem, `muted`)" — `text-caption`
 * is exactly that size. */
const swatchOverflowClass = computed(() => [
  'eldra:text-caption eldra:text-muted',
  props.classes?.swatchOverflow,
]);

/**
 * Spec "Product card" → Sizes, "Quick add" row: "extra 0.5rem (`space-2`) above" — on top of the
 * standard 0.75rem (`space-3`) rhythm the rest of the card uses between `media`/`body`, so
 * `mt-5` (1.25rem = 0.75rem + 0.5rem) rather than a second, separately-tracked margin.
 *
 * `relative z-10` (the API contract): the quick-add control sits above the title link's card-covering
 * `::after` (which carries no `z-index` of its own, so the browser's default stacking order would
 * otherwise let source order decide, and the link is later in the DOM here) — this is what makes
 * "clicking quick add never navigates" true regardless of DOM order.
 */
const quickAddClass = computed(() => [
  'eldra:relative eldra:z-10 eldra:mt-5',
  props.classes?.quickAdd,
]);

/**
 * The loading root's own class (spec "Product card" → Variants, Loading row). The loading branch
 * in the template below renders a plain `<div role="group">`, not `<article role="group">`: the
 * ARIA-in-HTML spec's allowed-roles table does not permit `group` on `<article>` (axe's
 * `aria-allowed-role` rule catches it), and there is no real article content to justify the tag
 * while loading anyway. A stray HTML comment was deliberately not left beside that `<div>` in the
 * template either — with `v-if`/`v-else` as the only two top-level nodes, Vue collapses them into
 * one conditional root and `wrapper.element` (and every `data-v-app` mount) is that element
 * directly; a sibling comment node there turns the whole template into a genuine multi-root
 * Fragment instead, and every one of those becomes the *mount container* `<div>` for the purposes
 * of `wrapper.element`/`.classes()`, not the card's own root — confirmed the hard way while
 * writing this component's own tests, which is why the explanation lives here instead.
 */
const skeletonClass = computed(() => [
  'eldra:flex eldra:h-full eldra:flex-col',
  props.classes?.skeleton,
]);
</script>

<template>
  <div
    v-if="loading"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="rootClass"
    role="group"
    aria-busy="true"
    :aria-label="messages.loadingProduct"
  >
    <div data-part="skeleton" :class="skeletonClass">
      <Skeleton variant="media" :ratio="ratio" />
      <div class="eldra:mt-3 eldra:flex eldra:flex-1 eldra:flex-col eldra:gap-1">
        <Skeleton variant="text" width="80%" />
        <Skeleton variant="text" width="35%" />
        <Skeleton variant="text" width="50%" />
      </div>
      <Skeleton variant="btn" class="eldra:mt-5" />
    </div>
  </div>

  <article
    v-else
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="rootClass"
    v-bind="liveAvailable"
  >
    <div data-part="media" :class="mediaClass">
      <Image
        :media="product.featuredImage"
        :decorative="!product.featuredImage"
        :ratio="ratio"
        rounded="lg"
        :classes="{ media: imageMediaClass }"
      />
      <div v-if="badgeKind || isSoldOut" data-part="badges" :class="badgesClass">
        <Badge
          v-if="showSaleBadge && saleBadgeLabel"
          variant="sale"
          :class="saleBadgeClass"
          :label="saleBadgeLabel"
          v-bind="saleLive"
        />
        <Badge
          v-else-if="showSaleBadge"
          variant="sale"
          :class="saleBadgeClass"
          :label="percentText"
          hidden-suffix=" off"
          :label-attrs="percentOffLive"
          v-bind="saleLive"
        />
        <Badge
          v-if="badgeKind === 'new' && (stableSale || !showSaleBadge)"
          variant="new"
          :class="newBadgeClass"
          :label="messages.newBadge"
          v-bind="saleLive"
        />
        <Badge v-if="isSoldOut" outline :class="classes?.soldOutBadge" :label="messages.soldOut" />
      </div>
    </div>

    <div data-part="body" :class="bodyClass">
      <p v-if="showVendorLine && vendorAbove" data-part="vendor" :class="vendorClass">
        {{ product.vendor }}
      </p>
      <component :is="headingTag" data-part="title" :class="titleClass">
        <component :is="linkAs ?? 'a'" data-part="link" :class="linkClass" v-bind="linkAttrs">{{
          product.title
        }}</component>
      </component>
      <div data-part="price" :class="priceClass">
        <span
          v-if="showNotSoldLine"
          data-part="notSold"
          :class="notSoldClass"
          v-bind="notSoldLive"
          :hidden="stableSold && soldIn"
          >{{ notSoldText }}</span
        >
        <Price
          v-if="showPrice"
          v-bind="soldTrueLive"
          :hidden="stableSold && !soldIn"
          :amount="product.price.amount"
          :compare-at="product.price.compareAt"
          :list-price="product.price.listPrice"
          :from="product.price.from"
          size="sm"
          :currency="currency"
          :locale="locale"
          :revalidating="revalidating"
          :announce="announce"
          :live-id="product.liveId"
        />
      </div>
      <p v-if="showVendorLine && !vendorAbove" data-part="vendor" :class="vendorClass">
        {{ product.vendor }}
      </p>
      <ul v-if="facts.length > 0" data-part="facts" :class="factsClass">
        <li v-for="(fact, index) in facts" :key="index" data-part="fact" :class="classes?.fact">
          {{ fact }}
        </li>
      </ul>
      <div v-if="showRatingResolved" data-part="rating" :class="ratingClass">
        <Rating :value="ratingValue" :count="ratingCount" />
      </div>
      <div
        v-if="showStockLine"
        data-part="stockLine"
        :class="stockLineClass"
        v-bind="soldTrueLive"
        :hidden="stableSold && !soldIn"
      >
        <StockBadge
          :level="stockLevel"
          :revalidating="revalidating"
          :announce="announce"
          :live-id="product.liveId"
        />
      </div>
      <template v-if="showSwatchesResolved">
        <div data-part="swatches" :class="swatchesClass" aria-hidden="true">
          <span
            v-for="colour in visibleSwatches"
            :key="colour.name"
            data-part="swatch"
            :class="swatchClass"
            :style="{ backgroundColor: colour.swatch }"
          />
          <span v-if="overflowCount > 0" data-part="swatchOverflow" :class="swatchOverflowClass"
            >+{{ overflowCount }}</span
          >
        </div>
        <VisuallyHidden>{{ messages.swatchesAvailable(swatches.length) }}</VisuallyHidden>
      </template>
    </div>

    <Button
      v-if="showQuickAddButton"
      data-part="quickAdd"
      variant="outline"
      size="md"
      block
      type="button"
      :class="quickAddClass"
      :classes="quickAddButtonClasses"
      :icon-left="quickAddIcon"
      :aria-label="quickAddName"
      v-bind="soldTrueLive"
      :hidden="stableSold && !soldIn"
      @click="onQuickAdd"
      >{{ quickAddText }}</Button
    >
    <Button
      v-if="showUnavailableButton"
      data-part="quickAdd"
      variant="outline"
      size="md"
      block
      disabled
      type="button"
      :class="quickAddClass"
      v-bind="unavailableSoldOut ? {} : notSoldButtonLive"
      :hidden="!unavailableSoldOut && stableSold && soldIn"
      ><template v-if="unavailableSoldOut">{{ messages.soldOut }}</template
      ><span v-else-if="stableSold" :data-eldra-scope="eldra.scope" v-bind="notSoldTexts">{{
        notSoldText
      }}</span
      ><template v-else>{{ notSoldText }}</template></Button
    >
  </article>
</template>
