<script setup lang="ts">
import { computed } from 'vue';
import { useEldraUiCurrency, useEldraUiLocale } from '../../composables/useLocale';
import { useMessages } from '../../composables/useMessages';
import { formatMinorAmount, type MinorAmountFormat } from '@eldrajs/sdk/format';
import {
  liveBelowListAttributes,
  liveBelowListPercentAttributes,
  liveCustomerPriceAttributes,
  liveMoneyAttributes,
  liveSaleAttributes,
  type LiveSaleField,
} from '@eldrajs/sdk/live';
import { createNumberFormat } from '../../utils/number-format';
import ValueText from '../internal/ValueText.vue';
import Spinner from '../spinner/Spinner.vue';
import type { PriceProps, PriceSize } from './types';
import { useEldraScope } from '../../composables/useEldraScope';

const eldra = useEldraScope();

const props = withDefaults(defineProps<PriceProps>(), {
  compareAt: undefined,
  listPrice: undefined,
  currency: undefined,
  locale: undefined,
  size: 'md',
  from: false,
  narrowSymbol: false,
  unitPrice: undefined,
  labels: undefined,
  lang: undefined,
  loading: false,
  revalidating: false,
  announce: true,
  classes: undefined,
  liveId: undefined,
  liveKind: undefined,
  liveField: undefined,
});

/**
 * `loading` wins when both are set (`PriceProps.revalidating`): there is no value to keep on
 * screen while the skeleton is showing, so a spinner beside it would be announcing the refresh of
 * something that is not there.
 */
const isRevalidating = computed(() => props.revalidating && !props.loading);

/**
 * The dim itself — `eldra-revalidating` (`tailwind.css`), which resolves
 * `--eldra-revalidating-opacity`. It is applied to each value part rather than to the root,
 * because CSS opacity composites down the tree: a dimmed root would take the spinner with it, and
 * a child cannot be more opaque than its parent. The spinner is the state's own signal and stays
 * at full strength.
 *
 * The dim says the amount on screen may be a moment old; the other half of the treatment is that
 * the amount *changing* is eased rather than simply replaced. `ValueText` (the inner span each
 * amount is rendered into, below) fades it in over `--eldra-duration-base` whenever its formatted
 * text changes, on the element that already holds the new text. Nothing fades out: a leaving half
 * would keep the previous amount on screen after `aria-busy`, the dim and the spinner had already
 * gone, which on a price is exactly the thing not to do. See `src/utils/valueFade.ts` for the
 * rest — why one element rather than a keyed `<Transition>`, and how reduced motion is answered.
 */
const dim = computed(() => (isRevalidating.value ? 'eldra:eldra-revalidating' : ''));

const ambientLocale = useEldraUiLocale();
const ambientCurrency = useEldraUiCurrency();
const messages = useMessages();

const locale = computed(() => props.locale ?? ambientLocale.value);

/**
 * The currency to format in: the prop, else whatever an ancestor provided — and `undefined` when
 * neither says. There is no guessed code (`useEldraUiCurrency`): a store whose currency nothing
 * has published gets its amounts as plain numbers, because a dollar sign in front of krónur is a
 * wrong price where a bare number is only an incomplete one.
 *
 * `''` is "no currency" here too, exactly as the composable reads it. It is not a code `Intl` can
 * accept, and it was the only way to decline one while that composable still defaulted — so a
 * consumer who still provides it, and the starter blocks that unwrap `CURRENCY_KEY` and pass the
 * value down as this **prop** (`blocks/search`, `blocks/product-carousel`), must get the same
 * plain number either way. Left to the invalid-code path it instead got a dev warning per instance
 * and a dangling separator in the DOM, so a page could show clean numbers in its `<Price>` elements
 * and `"4.800 "` in every `ProductCard` beside them.
 */
const currency = computed(() => {
  const code = props.currency ?? ambientCurrency.value;
  return code === '' ? undefined : code;
});

/**
 * Spec "Price" → Properties, `compareAt` row: "Sale state turns on automatically only when
 * `compareAt > amount`; otherwise it is ignored." A `compareAt` equal to or below `amount` is not
 * a sale — a store correcting a price upward must not render a struck-through "discount".
 */
/**
 * A signed-in customer's own price below the list price (`PriceProps.listPrice`, WS-2066). It is
 * not a sale and outranks one: a customer's price is no reduction from a prior price, so the sale
 * colour, labels and compare-at stay off while it shows.
 */
const isMember = computed(() => props.listPrice != null && props.listPrice > props.amount);

const isSale = computed(
  () => !isMember.value && props.compareAt != null && props.compareAt > props.amount
);

/**
 * How far below the list price, a whole percent rounded **down** so the claim is never larger than
 * the truth; `null` below 1%, where the line is left out.
 */
const belowListPercent = computed(() => {
  if (!isMember.value) return null;
  const list = props.listPrice as number;
  const percent = Math.floor(((list - props.amount) / list) * 100);
  return percent >= 1 ? percent : null;
});

/**
 * Amounts arrive in minor units (spec "Price" → Properties, `amount` row: "in minor units
 * (cents)") and are written by `@eldrajs/sdk/format`'s `formatMinorAmount` — the one function that
 * decides a price's text, shared with the router that rewrites a prerendered page's live values
 * (`@eldrajs/sdk/live`), so a swapped-in amount reads exactly as the baked one did. Its rules, in
 * short:
 *
 * - the currency's own minor-unit count (2 for `USD`, 0 for `ISK`, from ICU data) divides the
 *   amount and is both the minimum and the maximum fraction count, so a price reads `"$48.00"`
 *   rather than `"$48"` and a króna price never grows decimals;
 * - `narrowSymbol` is the prop, `false` by default and the same default `CurrencyInput` carries:
 *   `"ISK 2,800"`, not `"kr 2,800"`, under `en-US`/`ISK` (see `PriceProps.narrowSymbol`);
 * - **no** currency is a plain decimal at ISO 4217's default two digits, with nothing after it — a
 *   dollar sign in front of krónur is a wrong price where a bare number is only an incomplete one;
 * - a code `Intl` **rejects** is a plain decimal with the raw code appended (`"1,234 XYZ1"`), the
 *   one thing a reader can still act on. It never throws, which matters inside a `computed`, where a
 *   throw breaks the whole render rather than just the price.
 *
 * The rejected code also warns once per bad code in dev, so the mistake is visible without taking
 * the page down. `lastWarnedInvalidCurrency` is a plain closure variable, not a `ref` — it exists
 * only to de-duplicate the warning — scoped to this component instance.
 */
let lastWarnedInvalidCurrency: string | null = null;
function warnInvalidCurrency(code: string): void {
  if (!import.meta.env?.DEV || lastWarnedInvalidCurrency === code) return;
  lastWarnedInvalidCurrency = code;
  console.warn(
    `[@eldrajs/ui] <Price currency="${code}"> is not a valid ISO 4217 currency code; falling ` +
      'back to plain number formatting.'
  );
}

/** Probed once per locale/currency change rather than per amount. */
const currencyRejected = computed(() => {
  const code = currency.value;
  if (code === undefined) return false;
  try {
    createNumberFormat({ locale: locale.value, style: 'currency', currency: code });
    return false;
  } catch {
    return true;
  }
});

const amountFormat = computed<MinorAmountFormat>(() => ({
  locale: locale.value,
  currency: currency.value,
  narrowSymbol: props.narrowSymbol,
}));

function formatAmount(minorUnits: number): string {
  if (currencyRejected.value && currency.value !== undefined) warnInvalidCurrency(currency.value);
  return formatMinorAmount(minorUnits, amountFormat.value);
}

/**
 * Live value markers (`PriceProps.liveId`): on the two inner spans whose text *is* the amount, so a
 * router rewriting the text touches nothing else. Nothing at all without a `liveId`.
 */
const currentLive = computed(() =>
  props.liveId
    ? liveMoneyAttributes({
        kind: props.liveKind ?? 'product',
        id: props.liveId,
        field: props.liveField ?? (props.from ? 'minPrice' : 'price'),
        minor: props.amount,
        ...amountFormat.value,
      })
    : {}
);
/** The price field a sale is measured against: a "from" price is the lowest. */
const saleField = computed<LiveSaleField>(() =>
  (props.liveField ?? (props.from ? 'minPrice' : 'price')) === 'minPrice' ? 'minPrice' : 'price'
);

/**
 * **A live price keeps one markup whether or not it is on sale** (WS-1943). A router may serve the
 * page in another currency than it was built in, where the record's sale is another (a compare-at
 * in euros and none in krónur). So with a `liveId` the sale parts — both hidden labels and the
 * struck-through compare-at — are always rendered, each with `data-eldra-sale` and
 * `data-eldra-on-sale` (`@eldrajs/sdk/live`'s `liveSaleAttributes`), and are hidden by that
 * attribute rather than left out; the current amount takes the sale colour from it the same way.
 * The router rewrites the attribute from the live values, and the hydrating app renders the same.
 * Without a `liveId` (or with an id outside the grammar) nothing changes: the parts exist only on a sale.
 */
const saleLive = computed(() =>
  props.liveId
    ? liveSaleAttributes({
        kind: props.liveKind ?? 'product',
        id: props.liveId,
        field: saleField.value,
        onSale: isSale.value,
      })
    : {}
);
const stableSale = computed(() => Object.keys(saleLive.value).length > 0);
const showsSale = computed(() => isSale.value || stableSale.value);
const saleOnlyClass = computed(() =>
  stableSale.value ? 'eldra:data-[eldra-on-sale=false]:hidden' : ''
);

const compareAtLive = computed(() =>
  props.liveId && (props.compareAt != null || stableSale.value)
    ? liveMoneyAttributes({
        kind: props.liveKind ?? 'product',
        id: props.liveId,
        field: 'compareAt',
        // With no compare-at the part is hidden, and the baked amount is the price's.
        minor: props.compareAt ?? props.amount,
        ...amountFormat.value,
      })
    : {}
);

/**
 * **A live price keeps one markup whether or not it is a customer's price** (WS-2095), as it does
 * for a sale. A prerendered page is the public one; a router serving it to a signed-in customer
 * writes their price in. So with a `liveId` the customer parts ("Your price", the list price's
 * label, the struck-through list price, "X% below list price") are always rendered, in the page's
 * own words, each with `data-eldra-customer-price` (or `data-eldra-below-list`) and
 * `data-eldra-on-customer-price`, and hidden by that attribute. The router turns them on and writes
 * the list price and the percentage, the only parts that are numbers; the words never leave the
 * theme. Without a `liveId` nothing changes: the parts exist only for a customer's price.
 */
const customerMarker = computed(() => ({
  kind: props.liveKind ?? 'product',
  id: props.liveId ?? '',
  field: saleField.value,
}));
const customerLive = computed(() =>
  props.liveId ? liveCustomerPriceAttributes({ ...customerMarker.value, on: isMember.value }) : {}
);
const stableCustomer = computed(() => Object.keys(customerLive.value).length > 0);
const showsCustomer = computed(() => isMember.value || stableCustomer.value);
const customerOnlyClass = computed(() =>
  stableCustomer.value ? 'eldra:data-[eldra-on-customer-price=false]:hidden' : ''
);
const belowListLive = computed(() =>
  stableCustomer.value
    ? liveBelowListAttributes({ ...customerMarker.value, on: belowListPercent.value !== null })
    : {}
);
const belowListPercentLive = computed(() =>
  stableCustomer.value ? liveBelowListPercentAttributes(customerMarker.value) : {}
);
const listPriceLive = computed(() =>
  stableCustomer.value
    ? liveMoneyAttributes({
        kind: props.liveKind ?? 'product',
        id: props.liveId as string,
        field: 'listPrice',
        // With no list price the part is hidden, and the baked amount is the price's.
        minor: isMember.value ? (props.listPrice as number) : props.amount,
        ...amountFormat.value,
      })
    : {}
);

const formattedCurrent = computed(() => formatAmount(props.amount));
const formattedCompareAt = computed(() =>
  props.compareAt != null ? formatAmount(props.compareAt) : ''
);
const formattedListPrice = computed(() =>
  isMember.value
    ? formatAmount(props.listPrice as number)
    : stableCustomer.value
      ? formatAmount(props.amount)
      : ''
);
const yourPriceText = computed(() => messages.value.yourPrice);
const listPriceLabel = computed(() => messages.value.listPrice);
const belowListText = computed(() =>
  belowListPercent.value === null ? '' : messages.value.belowListPrice(belowListPercent.value)
);
/**
 * The "X% below list price" sentence around its number, so a router can write the number alone
 * (WS-2095). Off a customer's price the number is `0` and the line hidden. A message whose text
 * does not contain the number as digits leaves it whole, with an empty number part.
 */
const belowListParts = computed(() => {
  const percent = belowListPercent.value ?? 0;
  const text = messages.value.belowListPrice(percent);
  const digits = String(percent);
  const at = text.indexOf(digits);
  return at < 0
    ? { before: text, number: '', after: '' }
    : { before: text.slice(0, at), number: digits, after: text.slice(at + digits.length) };
});
const showsBelowList = computed(() => belowListText.value !== '' || stableCustomer.value);

/** Spec "Price" → Anatomy, part 4: "$5.10 / 100 g" — the formatted per-unit amount plus
 * `messages.perUnit`'s separator and the caller's own `per` text, rendered verbatim. */
const formattedUnitLine = computed(() => {
  if (!props.unitPrice) return '';
  const amount = formatAmount(props.unitPrice.amount);
  return `${amount} ${messages.value.perUnit(props.unitPrice.per)}`;
});

/**
 * `labels` overrides each of the three texts independently (spec "Price" → Properties, `labels`
 * row); anything not overridden falls back to `useMessages()`, so a consumer overriding only
 * `from` still gets the default hidden sale/regular labels.
 */
const saleLabel = computed(() => props.labels?.sale ?? messages.value.salePrice);
const regularLabel = computed(() => props.labels?.regular ?? messages.value.regularPrice);
const fromLabel = computed(() => props.labels?.from ?? messages.value.from);

/**
 * Only `sm` and `lg` set an explicit size; `md` inherits (spec "Price" → Sizes, Current column:
 * "inherits parent (1rem by default)") — see `text-price-sm`/`text-price-lg` in `tailwind.css`.
 */
const SIZE_CLASS: Record<PriceSize, string> = {
  sm: 'eldra:text-price-sm',
  md: '',
  lg: 'eldra:text-price-lg',
};

/**
 * Spec "Section" → "Colour switching on primary and accent sections": "Price … (outside cards)
 * inherit `primary-contrast`/`accent-contrast`; sale colour dropped." The same `section-primary:` /
 * `section-accent:` variants `Button` and `Link` use: they match below any element with
 * `data-section="primary|accent"` (a coloured `Section`, or an app's own). These utilities are
 * layered on top of every part's own colour class rather than replacing it, so on an ordinary
 * section they do nothing at all, and on a coloured one they win over it, as `Link`'s `SECTION`
 * constant does.
 */
const SECTION =
  'eldra:section-primary:text-primary-contrast ' + 'eldra:section-accent:text-accent-contrast';

/**
 * `w-full` applies only while `loading`. The skeleton below is `w-[35%]`, and a percentage width
 * on a flex item cannot resolve against a flex container whose own width is `auto` —
 * `inline-flex`'s ordinary shrink-to-fit sizing — so without this the skeleton silently collapses
 * to 0 and renders invisible (confirmed empirically: both the `Loading` and `ReducedMotion`
 * screenshots were blank before this was added). Giving the root a definite width exactly when
 * there is a percentage child depending on one fixes it without affecting the ordinary
 * (non-loading) inline-flex row, which has no such child.
 */
const rootClass = computed(() => [
  'eldra:inline-flex eldra:flex-wrap eldra:items-baseline eldra:gap-x-2 eldra:gap-y-0',
  props.loading && 'eldra:w-full',
  SIZE_CLASS[props.size],
]);

/** Spec "Price" → States: Regular current is `text`; Sale current is `accent`. */
const currentClass = computed(() => [
  'eldra:text-price-current',
  stableSale.value
    ? 'eldra:text-text eldra:data-[eldra-on-sale=true]:text-accent'
    : isSale.value
      ? 'eldra:text-accent'
      : 'eldra:text-text',
  SECTION,
  dim.value,
  props.classes?.current,
]);

/** Spec "Price" → Anatomy, part 3: a real `<s>`, `muted`, struck through at 1px. */
const compareAtClass = computed(() => [
  'eldra:text-price-secondary eldra:text-muted eldra:line-through eldra:decoration-1',
  saleOnlyClass.value,
  SECTION,
  dim.value,
  props.classes?.compareAt,
]);

/** The customer state's visible "Your price" label: muted, like "From". */
const yourPriceClass = computed(() => [
  'eldra:text-price-secondary eldra:text-muted',
  SECTION,
  dim.value,
  customerOnlyClass.value,
  props.classes?.yourPrice,
]);

/** The list price beside "Your price": struck through and muted, exactly as a compare-at. */
const listPriceClass = computed(() => [
  'eldra:text-price-secondary eldra:text-muted eldra:line-through eldra:decoration-1',
  SECTION,
  dim.value,
  customerOnlyClass.value,
  props.classes?.listPrice,
]);

/** "X% below list price", on a line of its own like the unit price. */
const belowListClass = computed(() => [
  'eldra:text-price-unit eldra:text-muted eldra:basis-full',
  SECTION,
  dim.value,
  customerOnlyClass.value,
  props.classes?.belowList,
]);

/** Spec "Price" → States, "From / unit" row: label `muted`. */
const fromClass = computed(() => [
  'eldra:text-price-secondary eldra:text-muted',
  SECTION,
  dim.value,
  props.classes?.from,
]);

const unitClass = computed(() => [
  'eldra:text-price-unit eldra:text-muted eldra:basis-full',
  SECTION,
  dim.value,
  props.classes?.unit,
]);

const srTextClass = computed(() => ['eldra:sr-only', saleOnlyClass.value, props.classes?.srText]);
/** The list price's hidden label, hidden with the customer parts. */
const srTextCustomerClass = computed(() => [
  'eldra:sr-only',
  customerOnlyClass.value,
  props.classes?.srText,
]);

/**
 * The two elements the fade plays on: an inner span per money value (`ValueText`), carrying
 * nothing of its own but the text and whatever `classes.currentValue`/`classes.compareAtValue`
 * adds. They exist so the fade and the dim are on different elements — opacity composites down the
 * tree, so the inner span fades 0 -> 1 *inside* the part's own `--eldra-revalidating-opacity`
 * instead of fighting it for the same property — and nothing else about the price's boxes changes:
 * an inline span in an inline formatting context adds no width, no line box and no baseline of its
 * own, and `tabular-nums` is inherited from the part.
 */
const currentValueClass = computed(() => props.classes?.currentValue);
const compareAtValueClass = computed(() => props.classes?.compareAtValue);
const listPriceValueClass = computed(() => props.classes?.listPriceValue);

/**
 * Spec "Price" → States, Loading row: "text skeleton (`surface-strong`) at 35% width" — every
 * other column is blank, so loading replaces the whole price with one shape rather than a
 * skeleton per part. `w-[35%]` is the spec's own literal percentage, not a rem magnitude with a
 * token to reach for, so it stays a percentage rather than a fixed width — the height still tracks
 * the current type size via the relative `0.85em`.
 * `eldra-skeleton` (`tailwind.css`) is the shimmer this component shares with the `Skeleton`
 * primitive a later task adds.
 */
const skeletonClass = computed(() => [
  'eldra:eldra-skeleton eldra:inline-block eldra:align-middle eldra:rounded-sm eldra:h-[0.85em] eldra:w-[35%]',
  props.classes?.skeleton,
]);

/**
 * The spinner takes no room at all: a flex item of width `0` whose `-ms-2` cancels, exactly, the
 * `gap-x-2` the root would otherwise put in front of it, with the circle itself absolutely
 * positioned inside that zero-width box and overflowing to the right of it. So the price's own
 * width, its characters and its line breaks are identical with the state on and off — which is
 * what "no layout shift" has to mean for a value that is already on screen and only being
 * refreshed — while the circle still lands immediately after the last amount. Anchoring it to the
 * root's own box instead (`absolute` + `start-full`) looked equivalent and is not: a `Price` is an
 * `inline-flex`, and a flex or grid parent stretches that box to the column, which put the spinner
 * at the far edge of the column rather than beside the price (caught in the screenshot baseline).
 *
 * It renders *before* the unit line in the template for a related reason: `unit` is `basis-full`,
 * so anything after it wraps onto a third line instead of sitting beside the amount.
 *
 * `size-[1em]` tracks the price's own type size at every `size` — the "≤ 1em" the refresh design
 * asks for — and its `start-[0.25em]` offset from the amount is in `em` for the same reason: a
 * fixed `0.25rem` reads as a sensible gap at `sm` and as crowding at `lg`. `self-center` centres
 * it on the line it sits in, and `text-muted` keeps it furniture beside the number rather than
 * part of it.
 */
const spinnerClass = computed(() => [
  'eldra:pointer-events-none eldra:relative eldra:-ms-2 eldra:flex eldra:h-[1em] eldra:w-0 eldra:shrink-0 eldra:self-center eldra:text-muted',
  props.classes?.spinner,
]);

/**
 * Named `srStatus`, not `status`: `LoadMore` already owns a visible `status` part ("Showing 24 of
 * 96"), and a page holding both — a collection grid is exactly that — makes `[data-part="status"]`
 * ambiguous for a consumer's own selector (it broke the starter's own `LoadMore` assertion the
 * first time round). `sr` also matches the package's existing `srText` part, which is the same
 * kind of thing: text present for assistive technology only.
 *
 * The live region is rendered whether or not there is anything to say, and only its text changes:
 * a region that arrives in the DOM already holding its message is announced unreliably, because a
 * screen reader takes the region and its content in one pass and has no change to report. It is
 * `sr-only` — the refresh is visible to a sighted reader as the dim and the spinner.
 *
 * `announce: false` drops the region outright (not just its text) for a page that says it once
 * itself: a grid of 24 refreshing cards otherwise holds 48 polite regions, each announcing
 * separately. `aria-busy` and the visual state are unaffected — the value is still marked busy,
 * the caller has simply taken over the sentence.
 */
const srStatusClass = computed(() => ['eldra:sr-only', props.classes?.srStatus]);
const srStatusText = computed(() => (isRevalidating.value ? messages.value.updatingPrice : ''));
</script>

<template>
  <p
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="rootClass"
    :lang="lang ?? undefined"
    :aria-busy="isRevalidating ? 'true' : undefined"
  >
    <!--
      Every space below is an explicit `{{ ' ' }}` interpolation, never whitespace-only text
      between tags: Vue's default template compiler strips any run of whitespace that contains a
      newline, so a "naturally" indented multi-line template renders with no space between parts
      at all — "Sale price$38.40" rather than "Sale price $38.40" (spec "Price" → Acceptance
      criteria: the sentence a screen reader reads is exactly "Sale price $38.40 Regular price
      $48.00"). This comment lives inside the root `<p>` rather than above it, so the template
      keeps a single root element instead of becoming a fragment.
    -->
    <span v-if="loading" data-part="skeleton" :class="skeletonClass" aria-hidden="true" />
    <template v-else>
      <template v-if="showsCustomer"
        ><span data-part="yourPrice" :class="yourPriceClass" v-bind="customerLive">{{
          yourPriceText
        }}</span
        >{{ ' ' }}</template
      ><template v-if="from"
        ><span data-part="from" :class="fromClass">{{ fromLabel }}</span
        >{{ ' ' }}</template
      ><template v-if="showsSale"
        ><span data-part="srText" :class="srTextClass" v-bind="saleLive">{{ saleLabel }}</span
        >{{ ' ' }}</template
      ><span data-part="current" :class="currentClass" v-bind="saleLive"
        ><ValueText
          data-part="currentValue"
          :class="currentValueClass"
          :text="formattedCurrent"
          v-bind="currentLive" /></span
      ><template v-if="showsSale"
        >{{ ' '
        }}<span data-part="srText" :class="srTextClass" v-bind="saleLive">{{ regularLabel }}</span
        >{{ ' '
        }}<s data-part="compareAt" :class="compareAtClass" v-bind="saleLive"
          ><ValueText
            data-part="compareAtValue"
            :class="compareAtValueClass"
            :text="formattedCompareAt"
            v-bind="compareAtLive" /></s></template
      ><template v-if="showsCustomer"
        >{{ ' '
        }}<span data-part="srText" :class="srTextCustomerClass" v-bind="customerLive">{{
          listPriceLabel
        }}</span
        >{{ ' '
        }}<s data-part="listPrice" :class="listPriceClass" v-bind="customerLive"
          ><ValueText
            data-part="listPriceValue"
            :class="listPriceValueClass"
            :text="formattedListPrice"
            v-bind="listPriceLive" /></s></template
      ><span v-if="isRevalidating" data-part="spinner" :class="spinnerClass" aria-hidden="true"
        ><Spinner class="eldra:absolute eldra:start-[0.25em] eldra:top-0 eldra:size-[1em]" /></span
      ><template v-if="showsBelowList"
        >{{ ' '
        }}<span data-part="belowList" :class="belowListClass" v-bind="belowListLive"
          >{{ belowListParts.before
          }}<span data-part="belowListPercent" v-bind="belowListPercentLive">{{
            belowListParts.number
          }}</span
          >{{ belowListParts.after }}</span
        ></template
      ><template v-if="unitPrice"
        >{{ ' ' }}<span data-part="unit" :class="unitClass">{{ formattedUnitLine }}</span></template
      >
    </template>
    <span v-if="announce" data-part="srStatus" :class="srStatusClass" aria-live="polite">{{
      srStatusText
    }}</span>
  </p>
</template>
