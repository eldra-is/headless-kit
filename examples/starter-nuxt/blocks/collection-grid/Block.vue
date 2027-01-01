<script setup lang="ts">
/**
 * Collection grid: a collection's products as a filterable, sortable card grid — a sticky filter
 * sidebar from 64rem of the block's own width, a filter drawer below that (and at every width in
 * `drawer-only`) (spec `02-blocks.md` "Collection grid", 3047–3170, over the shared "Product grid"
 * and "Progress bar" parts at 3036–3045) — or, in `filter-bar`, one horizontal row of filter chips
 * above the grid from 64rem, the same filter drawer below it (WS-1987), with the applied filters as
 * removable tags under it (see `isBar`).
 *
 * **Where the data comes from.** Everything a shopper sees — cards, prices, filter values, counts,
 * the total — is `useStorefront().catalog.collectionProducts()`; the CMS fields only configure the
 * block and carry the empty-state copy. The collection is the `collection` reference field when an
 * author picked one, else `route.collectionHandle` (the field's own help text: "Leave empty on a
 * collection page to use that collection"). Cards are always built by `toProductCard()`, the
 * one mapping every commerce block shares.
 *
 * **Where the state goes.** Selected filters, sort, columns and page belong in the URL so results
 * can be shared and the back button works (spec Do/Don't), but `blocks/**` may not touch a router:
 * the block writes its state out through `route.setQuery()` — the one writer `StorefrontRoute`
 * exposes — and the page turns that into a URL. It reads back only what that interface can give
 * back: `route.page`, which is what makes the `pages` style's numbered links real navigation rather
 * than component state. Filters, the price range, the sort and the column count are read back the
 * same way — `route.filters` is the generic bag every query key but the five typed ones lands in
 * (`QUERY_KEY` below is this block's own spelling of them) — so a shared URL restores the whole
 * grid state and the prerendered page stays the unfiltered one.
 *
 * **Two requests, not one.** The grid's request is driven by the *applied* selection. The drawer's
 * "Show N products" button needs the count for the *pending* one before it is applied — the spec is
 * explicit both that the number is live and that nothing else on the page may change until the
 * button is pressed (3.2.2) — so a second, `pageSize: 1` request answers only that. Its handle
 * stays `null` until the drawer is first opened, so a page nobody filters on never makes it.
 *
 * **Paging.** `load-more` grows one request's window (`pageSize × pagesLoaded`) so the grid keeps
 * every card already on screen, and hands the count, the decorative progress bar and the button to
 * the package's `LoadMore`. `pages` renders `Pagination` over real `hrefForPage` links routed by
 * `EldraRouterLink`, with `route.page` as the current page; its own `@container` already shows the
 * compact form below 48rem, which is why `compact` is left at its default.
 *
 * The filter groups themselves — and why they are not `Accordion`/`AccordionItem` — are documented
 * in `parts/FilterGroups.vue`.
 */
import {
  computed,
  defineComponent,
  h,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
  type Component,
  type ComputedRef,
} from 'vue';
import {
  Badge,
  Button,
  Chip,
  Container,
  Drawer,
  EditorPlaceholder,
  EmptyState,
  FieldWrapper,
  FilterPanel,
  LoadMore,
  Pagination,
  Popover,
  ProductCard,
  Section,
  Select,
  Skeleton,
  VisuallyHidden,
  appliedFilters,
  useMessages,
  type FilterFacet,
  type FilterFacetLayout,
  type FilterSelection as UiFilterSelection,
  type SelectOption,
  type UiMessages,
} from '@eldrajs/ui';
import { liveListAttributes } from '@eldrajs/sdk/live';
import { useEldraLink, useEldraListingArrival } from '@eldrajs/theme-vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { authorText } from '../../app/utils/authorText';
import { useEditing } from '../../app/composables/useEditing';
import { iconComponent } from '../../app/composables/iconComponent';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useQuickAdd } from '../../app/composables/useQuickAdd';
import { I18nT, useI18n } from 'vue-i18n';
import { useUiId } from '../../app/composables/useUiId';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { toProductCardEntries } from '../../app/storefront/toProductCard';
import { productCardLook, useProductCardCurrencies } from '../../app/storefront/productCardLook';
import { useMoney } from '../../app/storefront/money';
import { useFactText } from '../../app/storefront/facts';
import {
  collectionSelector,
  selectorNeedsPublish,
  selectorSlug,
} from '../../app/storefront/collectionSelector';
import type { CatalogFacets, StorefrontCollectionSelector } from '../../app/storefront/types';
import { canonicalAvailabilityValues, cleanBounds } from '../../app/storefront/facets';
import { CATALOGUE_PATH } from '../../app/storefront/categories';
import { categoryHref, safeHref } from '../../app/utils/links';
import {
  applyPanelSelection,
  buildFilterFacets,
  defaultPriceStep,
  facetSourceMap,
  FIXED_FILTER_SOURCES,
  fitPriceStep,
  formatPriceRange,
  isFilterFieldSource,
  isFilterSource,
  optionKeyOf,
  optionSourceFor,
  panelSelectionFor,
  rangeKeyOf,
  rangeSourceFor,
  parsePriceRange,
  usableOptionKey,
  priceSpanOf,
  queryKeyFor,
  spanWithRange,
  toggleKeyOf,
  toggleSourceFor,
  widenPriceSpan,
  type FilterFieldSource,
  type FilterSelection,
  type FilterSource,
  type PriceRange,
  type PriceSpan,
} from './parts/groups';

/**
 * `Button.iconLeft`, `Select.leadingIcon` and `EmptyState.icon` each take an already-bound icon
 * component, while `EldraIcon` needs a `name` prop bound first. The theme's shared name→component
 * adapter (`app/composables/iconComponent.ts`) builds one and caches it per name at module scope,
 * so a re-render never remounts (and re-fetches) it.
 */
/** The filter icon (Filter button and the no-results empty state) and the mobile sort trigger's. */
const AdjustmentsIcon = iconComponent('adjustments');
const SortIcon = iconComponent('arrows-sort');
/**
 * `ProductCard` carries its own `min-w-56` so a card alone never collapses, but a grid track is
 * the width it is: two tracks of 14rem plus a gap do not fit a phone, and the card's minimum
 * would push the second column off the edge. The track decides the width here, as in the carousel.
 */
const CARD_CLASS = 'min-w-0';
/**
 * The grid is its own stacking context, so nothing a card lifts — its badges, its "+ Add" (both
 * `z-10`) — can rise above the sticky filter bar (also `z-10`, but earlier in the page) as the
 * grid scrolls under it (WS-1277).
 */
const GRID_LAYER_CLASS = 'isolate';
/** The freshly-inserted editor hint's box icon (spec States, "Empty (freshly inserted)"). */
const BoxIcon = iconComponent('box');

interface SortOptionField {
  option?: string;
  label?: string;
}
interface FilterField {
  source?: string;
  label?: string;
  collapsed?: boolean;
}

const props = defineProps<{ entry: EldraBlockEntry<'collection-grid'> }>();
const { data } = useBlockData(props, 'collection-grid');
const editing = useEditing();
const { t } = useI18n();
const storefront = useStorefront();
/** "+ Add" on each card: the shared quick add (`app/composables/useQuickAdd.ts`). */
const quickAdd = useQuickAdd();
const route = storefront.route;

const uid = useUiId();
const drawerId = `collection-grid-drawer-${uid}`;
/** The drawer foot's own two strings ("Clear all", "Show N products") — the panel's own copy of
 *  them is hidden now (see the drawer template below), so this block draws them itself, from the
 *  same `@eldrajs/ui` default messages `FilterPanel` would have read, rather than a second copy of
 *  the English text in this file's own locale. */
const filterPanelMessages = useMessages();
/** The grid's own visually hidden `h2` names the list of cards (spec Accessibility: "The grid has a
 *  visually hidden `h2` 'Products'"). */
const productsHeadingId = `collection-grid-products-${uid}`;

type Variant = 'sidebar' | 'drawer-only' | 'filter-bar';
const variant = computed<Variant>(() =>
  data.value.variant === 'drawer-only'
    ? 'drawer-only'
    : data.value.variant === 'filter-bar'
      ? 'filter-bar'
      : 'sidebar'
);
const hasSidebar = computed(() => variant.value === 'sidebar');
/**
 * **`filter-bar`**: from 64rem, one horizontal row of filter chips above the grid instead of a
 * sidebar; below it, the Filter button and the same drawer as the other variants (WS-1987) — a chip per group that opens that group's own `FilterPanel` in a `Popover`, a pressed chip
 * per on/off value (In stock only), and the sort on the far end — with the applied filters as
 * removable tags under it beside the count. Only the **layout** differs: every change goes through
 * the sidebar's own live path (`onPanelChange` and its debounce, `onPanelRemove`'s focus rule,
 * `onClearAll`), so the requests, the URL and the results are exactly the sidebar variant's.
 */
const isBar = computed(() => variant.value === 'filter-bar');

/** The column counts the field, the Select and a shared URL all agree on. */
const COLUMN_CHOICES = ['2', '3', '4'];

const columnsField = computed(() => normaliseChoice(data.value.columns, COLUMN_CHOICES, '3'));
const pageSize = computed(() =>
  Number(normaliseChoice(data.value.pageSize, ['12', '24', '48'], '24'))
);
const isLoadMore = computed(
  () =>
    normaliseChoice(data.value.paginationStyle, ['load-more', 'pages'], 'load-more') === 'load-more'
);
const showColumnSelect = computed(() => data.value.showColumnSelect !== false);

function normaliseChoice(value: unknown, allowed: string[], fallback: string): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  return allowed.includes(raw) ? raw : fallback;
}

// ---------------------------------------------------------------------------------------------
// The collection
// ---------------------------------------------------------------------------------------------

/**
 * **What the grid lists**: one collection (the default, and every grid this theme shipped before),
 * the whole catalogue — the `/products` page, where the scope is the store rather than a curated
 * list — or one **category** and everything under it, which is the `/categories/:path*` page.
 *
 * A block-level `select` rather than a meaning overloaded onto an empty `collection`, for the same
 * reason `priceSlider` is one: an empty reference already means "take it from the route", which is
 * exactly what a collection *template* relies on, so reading it as "all products" instead would turn
 * every seeded collection page into the catalogue the moment its route stopped resolving. Adding a
 * value to an existing `select` costs nothing either — the scanner compares type, localization and
 * cardinality, never an enum's members — so the block stays version 3 and no author's configured
 * filter list is retired.
 *
 * The two route-scoped values read the committed route and are **captured at setup**, never watched:
 * a result is keyed by its sources' values at creation, and this block sits on pages that are not
 * category pages, so a live source would re-key the grid onto whatever the shopper clicked towards
 * (`StorefrontResult`'s own "sources final at setup time" rule — `breadcrumbs` captures
 * `route.productHandle` for exactly the same reason).
 */
const catalogueScope = computed(() => data.value.scope === 'catalogue');
const categoryScope = computed(() => data.value.scope === 'category');
/** The category page's own category: the canonical path the read is scoped by, and the leaf slug
 *  the `category` filter group lists the children of. */
const routeCategoryPath = route.categoryPath;
const routeCategorySlug = route.categorySlug;
/** Which category the filter panel should offer the children of — `null` in every other scope, so
 *  `facetValuesFor` keeps the whole-tree family it always drew. */
const categoryScopeSlug = computed(() => (categoryScope.value ? routeCategorySlug : null));
/** Both scopes that come from the route rather than from a picked collection read the *catalogue*
 *  endpoint; only the category one narrows it. */
const storeWideScope = computed(() => catalogueScope.value || categoryScope.value);
/**
 * The one request option a category page adds, spread into both read option objects so neither can
 * drift: the scope's own canonical path, which narrows the catalogue read to that category's whole
 * subtree (`StorefrontCatalog.products`). Spread rather than written as `categoryPath: … ??
 * undefined`, so a grid in any other scope sends an options object byte-identical to the one it
 * always sent — and therefore keys the same result the build prerendered.
 */
const categoryScopeOption = computed<{ categoryPath?: string }>(() =>
  categoryScope.value && routeCategoryPath !== null ? { categoryPath: routeCategoryPath } : {}
);

/**
 * Which collection this grid shows. `collection` is the `reference` field an
 * author picks in Studio; it stores the collection's id, so a renamed collection
 * cannot silently empty the block. It replaced a `collectionHandle` string field
 * in version 3 — a handle a merchant retyped went stale the moment the
 * collection was renamed, and the field is not read here any more even when an
 * entry still carries the retired value (Core keeps it as `collectionHandle__v2`
 * and nothing in this theme looks at it). `route.collectionHandle` is the
 * collection template's own segment, the case the field is meant to be left
 * empty for.
 *
 * `collectionSelector` prefers the reference's resolved `slug`, falls back to its
 * bare id (a page builder draft overlay, or a depth-0 read — see
 * `app/storefront/collectionSelector.ts`) and only then to the route: a picked
 * collection overrides it, which is what its help text promises.
 */
const selected = computed<StorefrontCollectionSelector | null>(() =>
  collectionSelector(data.value.collection, route.collectionHandle)
);
/** The handle, when the collection is known by one. `collection()` below and the
 *  `/collections/<slug>` paging links have no other key to work from; the grid
 *  itself goes through `selected`, so an id-only collection still loads. */
const collectionHandle = computed<string | null>(() => selectorSlug(selected.value));
/**
 * **Whether this grid has a scope to read at all.** The catalogue always has one; a collection has
 * one once a reference is picked or the route resolved a collection; a **category** has one only on
 * a page whose route resolved a category — there is nothing to fall back to, and falling back to
 * the catalogue would answer a category page with the whole store.
 */
const hasCollection = computed(() => {
  if (categoryScope.value) return routeCategoryPath !== null;
  return catalogueScope.value || selected.value !== null;
});
/** The catalogue needs nothing bound, so there is nothing to hint about; the other two each have
 *  their own thing missing, and their own sentence for it. */
const showNoCollectionHint = computed(
  () => editing.value && !storeWideScope.value && !hasCollection.value
);
/** A `category` grid on a page that resolves no category: nothing to pick, so the hint says where
 *  the category comes from rather than asking for one. */
const showNoCategoryHint = computed(
  () => editing.value && categoryScope.value && !hasCollection.value
);

/**
 * The collection's own record, for the section label and the paging links. Never asked for in the
 * catalogue scope — an **empty source**, not a live one, because a result's sources are part of its
 * cache key and a key that resolves differently after hydration misses the payload the build left
 * (`StorefrontResult`'s own rule).
 */
const collectionInfoHandle = computed(() => (storeWideScope.value ? null : collectionHandle.value));
const collection = storefront.catalog.collection(collectionInfoHandle);
const collectionTitle = computed(
  () => collection.data.value?.title ?? collectionHandle.value ?? ''
);
/** Falls back to the plain noun when nothing names the collection yet — an
 *  id-only reference has no title and no handle to borrow one from, and an empty
 *  `{collection}` would leave the landmark named " products". */
const sectionLabel = computed(() =>
  storeWideScope.value || collectionTitle.value === ''
    ? t('grid.products')
    : t('grid.sectionLabel', { collection: collectionTitle.value })
);

// ---------------------------------------------------------------------------------------------
// Applied state (sidebar: live) and the drawer's pending copy
// ---------------------------------------------------------------------------------------------

/**
 * Seeded from `route.filters`/`route.sort`/`route.columns` — "a shared URL restores the whole grid
 * state" (spec Do/Don't). From here the block owns this state and writes every change back through
 * `publishState()`; `adoptRouteState()` below is the other direction, for the moves the block does
 * not make itself.
 */
/**
 * **The author's own `filters[]` rows**, as sources this block understands — `options` included, which
 * is the one that is not a group but a stand-in for every option key the store has. Read in several
 * places (the groups, the chips, the query keys), and the only place the field's raw shape is
 * validated.
 *
 * An explicit `option:<key>` row whose key would take a query key something else already owns is
 * dropped here, with the same dev warning a facet-sourced one gets (`usableOptionKey`), so the
 * collision is refused wherever it enters rather than in one of the two paths.
 */
const filterFields = computed(() =>
  ((data.value.filters ?? []) as FilterField[]).filter(
    (row): row is FilterField & { source: FilterFieldSource } => {
      if (!isFilterFieldSource(row.source)) return false;
      const key = optionKeyOf(row.source);
      return key === null || usableOptionKey(key) !== null;
    }
  )
);

/** Whether the author asked for every option key the store has (`options`). */
const wantsEveryOption = computed(() => filterFields.value.some((row) => row.source === 'options'));

/** The option keys the author named themselves — final at setup time, unlike everything else.
 *  `filterFields` has already dropped any that collide with a reserved query key. */
function explicitOptionKeys(): string[] {
  const keys: string[] = [];
  for (const row of filterFields.value) {
    const key = optionKeyOf(row.source);
    if (key !== null && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

/**
 * **The option keys a URL may be read through**, which is the one thing an open-ended source
 * vocabulary costs: there is no closed list to enumerate when reading the query string.
 *
 * A key is readable only when the store is known to have an option for it — an explicit
 * `option:<key>` row, or, under `options`, a key the storefront's facets actually answer. **Not any
 * unknown query key**: `?ref=newsletter` would otherwise become `option:ref`, draw a chip and go out
 * in the request, a filter nobody set and promised to the shopper in their own URL. And never a key
 * another filter or the page's own route state already owns (`usableOptionKey`).
 *
 * The facets are only known after a read has answered, which is exactly when a query string is read
 * anyway: the prerendered page is always the unfiltered one and `adoptRouteState()` is what picks the
 * query up after mount (see its own comment). A key already in the selection stays readable whatever
 * the facets say now, so a later read that cannot describe the family does not silently drop a filter
 * the chips and the URL both show.
 */
function readableOptionKeys(selected: FilterSelection): string[] {
  const keys = explicitOptionKeys();
  const add = (key: string | null): void => {
    const usable = usableOptionKey(key);
    if (usable !== null && !keys.includes(usable)) keys.push(usable);
  };
  if (wantsEveryOption.value) {
    for (const option of facets.value?.options ?? []) add(option.key);
    for (const source of Object.keys(selected)) add(optionKeyOf(source));
  }
  return keys;
}

/** The store's number fields a URL may be read through: as the option keys, those the facets name and
 *  any the shopper has set already. */
function readableRangeKeys(selected: FilterSelection): string[] {
  if (!wantsEveryOption.value) return [];
  return [
    ...new Set([
      ...(facets.value?.ranges ?? []).map(({ key }) => key),
      ...Object.keys(selected).flatMap((source) => rangeKeyOf(source) ?? []),
    ]),
  ];
}

/** Every filter source a query key is read into, price excluded (it has its own two bounds). Every
 *  toggle key the store currently answers (`facets.toggles[]`) is managed the same way an option
 *  key is — there is no author-facing row for one, so there is no "explicit" half to this list. */
function managedSources(
  optionKeys: readonly string[],
  toggleKeys: readonly string[],
  rangeKeys: readonly string[] = []
): FilterSource[] {
  const out: FilterSource[] = FIXED_FILTER_SOURCES.filter((source) => source !== 'price');
  for (const key of optionKeys) out.push(optionSourceFor(key));
  for (const key of toggleKeys) out.push(toggleSourceFor(key));
  for (const key of rangeKeys) out.push(rangeSourceFor(key));
  return out;
}

function filterSelectionFromRoute(
  optionKeys: readonly string[],
  toggleKeys: readonly string[],
  rangeKeys: readonly string[] = []
): FilterSelection {
  const out: FilterSelection = {};
  for (const source of managedSources(optionKeys, toggleKeys, rangeKeys)) {
    const values = route.filters[queryKeyFor(source)];
    if (values === undefined || values.length === 0) continue;
    // `availability` is the one source with a vocabulary of its own rather than the store's, so a
    // spelling from a link shared before the platform's `in_stock`/`out_of_stock` landed is folded
    // into the current one here. The block's own state then only ever holds values the panel
    // offers: an unfolded `in-stock` ticked nothing and rendered an untranslated third checkbox
    // (and chip) beside the two real ones. A value from no vocabulary at all is dropped — the pass
    // ignores it too (`facets.ts`), so a chip for it would promise a filter nothing applies.
    // A toggle is a single yes/no flag rather than a value list: any non-empty query value means
    // on, normalised to the one marker the block's own selection holds for it (`['1']`).
    const next =
      source === 'availability'
        ? canonicalAvailabilityValues(values)
        : toggleKeyOf(source) !== null
          ? ['1']
          : rangeKeyOf(source) !== null
            ? [cleanBounds(values[0]) ?? ''].filter((bounds) => bounds !== '')
            : [...values];
    if (next.length > 0) out[source] = next;
  }
  return out;
}

/**
 * The selection a page is **created** with: the author's own option rows and nothing else, because
 * no read has answered yet — a toggle key is never explicit, so there is none to read at creation
 * either. Everything else arrives through `adoptRouteState()` after mount — which is the same
 * reason the first paint is the unfiltered collection either way.
 */
function initialFilterSelection(): FilterSelection {
  return filterSelectionFromRoute(explicitOptionKeys(), []);
}

/** The price range the URL carries, sanitised the way a typed one is. */
function routePriceRange(): PriceRange {
  return parsePriceRange(route.filters.price?.[0]);
}

const selection = ref<FilterSelection>(initialFilterSelection());
const initialPrice = routePriceRange();
const priceMin = ref(initialPrice.min);
const priceMax = ref(initialPrice.max);

/**
 * The author's own sort rows this block's strings can name at all — `data.value.sortOptions` run
 * through `SORT_LABEL`, with no regard yet for what this scope's own read can or cannot honour.
 * `sort`'s own settling below needs exactly this, and nothing more: `data.value` is the block's own
 * field data, so this is the same on the server's render and on whatever reads it before any
 * network call has gone out, which is what lets `sort` reach its final value — stably, with
 * nothing left to correct — before `products` further down even exists. (`sort` feeds
 * `requestOptions`, one of `products`'s own reactive sources, so a `sort.value` write *after*
 * `products` exists is a second, real request under it — seen once, the hard way: a page that
 * should ask for its collection once asked twice, because a later correction changed the very
 * value the first request's key was built from.) The render-facing `sortOptions`, further down,
 * narrows this once the scope has actually answered.
 */
const configuredSortOptions = computed<SelectOption[]>(() => {
  const SORT_LABEL: Record<string, string> = {
    featured: t('grid.sortFeatured'),
    'best-selling': t('grid.sortBestSelling'),
    'price-asc': t('grid.sortPriceAsc'),
    'price-desc': t('grid.sortPriceDesc'),
    newest: t('grid.sortNewest'),
  };
  const rows = (data.value.sortOptions ?? []) as SortOptionField[];
  return rows
    .filter((row): row is SortOptionField & { option: string } => {
      return typeof row.option === 'string' && row.option in SORT_LABEL;
    })
    .map((row) => ({
      value: row.option,
      label: authorText(row.label) || SORT_LABEL[row.option]!,
    }));
});
/**
 * `configuredSortOptions` minus what this scope's read is **known** not to sort by before it
 * answers: the catalogue-wide read (`/products` and a category page) has no `featured` order
 * (`StorefrontCatalog.catalogueUnsortable`). Settling on this rather than on the answer is what
 * keeps the build and the browser on one key: the build's render never re-runs the answer-driven
 * correction below, so a grid that started on `featured` was prerendered on it and then read
 * again, sorted, in every visitor's browser (WS-1588).
 */
const settleableSortOptions = computed<SelectOption[]>(() => {
  const unsortable = storeWideScope.value ? (storefront.catalog.catalogueUnsortable ?? []) : [];
  return configuredSortOptions.value.filter((option) => !unsortable.includes(option.value));
});
const sort = ref(
  route.sort !== null && settleableSortOptions.value.some((option) => option.value === route.sort)
    ? route.sort
    : ''
);
watch(
  settleableSortOptions,
  (options) => {
    if (options.length === 0) {
      sort.value = '';
    } else if (!options.some((option) => option.value === sort.value)) {
      sort.value = options[0]!.value;
    }
  },
  { immediate: true }
);

/** The shopper's own column choice, seeded from `route.columns` (a shared URL) when it names a
 *  valid option, else the field's own default — and reset whenever the field's default changes. */
const columnsChoice = ref(
  route.columns !== null && COLUMN_CHOICES.includes(route.columns)
    ? route.columns
    : columnsField.value
);
watch(columnsField, (value) => {
  columnsChoice.value = value;
});
const columnOptions = computed<SelectOption[]>(() =>
  COLUMN_CHOICES.map((value) => ({ value, label: value }))
);

/** `load-more` grows the window rather than paging; any filter or sort change starts over. */
const pagesLoaded = ref(1);
const currentPage = computed(() => {
  const page = Math.trunc(route.page);
  return Number.isFinite(page) && page > 0 ? page : 1;
});

// ---------------------------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------------------------

/**
 * `filters` as the storefront takes it: one entry per filter source with at least one value, plus
 * the price range as a single `"<min>-<max>"` value with either end allowed to be empty ("no
 * bound"). `undefined` rather than `{}` when nothing is selected, so an unfiltered request looks
 * exactly like one made before any filter existed.
 */
function requestFiltersFor(
  values: FilterSelection,
  min: string,
  max: string
): Record<string, string[]> | undefined {
  const out: Record<string, string[]> = {};
  for (const [source, selected] of Object.entries(values)) {
    if (selected && selected.length > 0) out[source] = [...selected];
  }
  const price = formatPriceRange({ min, max });
  if (price !== null) out.price = [price];
  return Object.keys(out).length > 0 ? out : undefined;
}

const requestFilters = computed(() =>
  requestFiltersFor(selection.value, priceMin.value, priceMax.value)
);

/**
 * How long a sidebar filter/price change waits for a sibling change before the read it drives goes
 * out, so three quick checkbox ticks reach the storefront as one request rather than three
 * superseded ones. One named constant rather than a literal, so the single number that answers
 * "how chainable does this feel" is greppable — and it is the window the drawer's own pending
 * count waits out too.
 */
const FILTER_DEBOUNCE_MS = 350;

/**
 * Everything the read takes, live — the page window, the sort and the filters, recomputed the
 * instant any of them moves. Nothing reads this directly: `requestOptions` below is the copy the
 * storefront actually sees, and the gap between the two is the debounce.
 */
const liveRequestOptions = computed(() => ({
  page: isLoadMore.value ? 1 : currentPage.value,
  pageSize: isLoadMore.value ? pageSize.value * pagesLoaded.value : pageSize.value,
  sort: sort.value === '' ? undefined : sort.value,
  filters: requestFilters.value,
  ...categoryScopeOption.value,
}));

/**
 * What the storefront read is actually given: `liveRequestOptions`, mirrored the moment it changes
 * — **unless** the sidebar has armed the window below, in which case the whole object is held back
 * until it expires. The visible state (`selection`, the chips, the price fields, the URL) still
 * writes at once, so nothing the shopper sees waits; only the request is held.
 *
 * **The whole object, not just `filters`.** A sidebar handler's own `publishState()` resets
 * `pagesLoaded` to 1 in the same turn it changes the selection, and that is one of this object's
 * inputs: holding `filters` alone meant a filter ticked after a Load more press fired an immediate
 * read for the reset page window carrying the *old* filters — 24 unfiltered cards replacing the 48
 * the shopper had loaded — and then the debounced one 350 ms later. Two requests, the first thrown
 * away. Mirroring the whole object closes that for every input at once, including the ones that
 * move with no handler of this block's at all (a `pages`-style page link, Back/Forward), which
 * keep reaching the read immediately because nothing is armed when they do.
 *
 * `liveRequestOptions` is a computed, so its value is reference-stable until an input really
 * changes: assigning it when nothing moved is a no-op and asks the storefront nothing.
 */
/** Whether a sidebar change is waiting out the window — the first half of `updating`. */
const debounceArmed = ref(false);
let filterDebounceTimer: ReturnType<typeof setTimeout> | null = null;

const requestOptions = shallowRef(liveRequestOptions.value);
watch(liveRequestOptions, (value) => {
  if (!debounceArmed.value) requestOptions.value = value;
});

/**
 * Arms the wait. Called by the sidebar's own live path (`onPanelChange`)
 * **before** it changes anything, so the mirror above never sees a half-applied change: a trailing
 * debounce, where each further arm restarts the window rather than queuing a second timer.
 */
function armFilterDebounce(): void {
  debounceArmed.value = true;
  if (filterDebounceTimer !== null) clearTimeout(filterDebounceTimer);
  filterDebounceTimer = setTimeout(() => {
    filterDebounceTimer = null;
    debounceArmed.value = false;
    requestOptions.value = liveRequestOptions.value;
  }, FILTER_DEBOUNCE_MS);
}

/** Resolves an armed wait at once — what every immediate-apply change calls (sort, columns, Load
 *  more, the drawer's own apply, Clear all, a removed chip), so its own read carries a sidebar
 *  change that was still waiting rather than leaving it stranded for another `FILTER_DEBOUNCE_MS`.
 *  A no-op when nothing was armed and nothing has changed.
 *
 *  **Call it after the handler's own change to a request input, never before.** The assignment is
 *  synchronous, so it queues the result's watcher at that point; a request input moved afterwards
 *  queues the mirror's watcher behind it, and the read goes out twice in the same tick — once on
 *  the half-applied value and once on the final one. Every handler below mutates first for exactly
 *  this reason. */
function flushFilterDebounce(): void {
  if (filterDebounceTimer !== null) {
    clearTimeout(filterDebounceTimer);
    filterDebounceTimer = null;
  }
  debounceArmed.value = false;
  requestOptions.value = liveRequestOptions.value;
}
/**
 * The grid's own read, from whichever scope the block is in. Both answer the same
 * `StorefrontCollectionProducts`, so everything below this line — the cards, the count, the facets, the
 * chips, the paging — is written once (`StorefrontCatalog.products`).
 *
 * Which one is **decided at setup and never changes**: `scope` is a field, so a result created under
 * one scope is never re-pointed at the other, and the unused scope's read is never created at all.
 */
const products = storeWideScope.value
  ? storefront.catalog.products(requestOptions)
  : storefront.catalog.collectionProducts(selected, requestOptions);

const items = computed(() => products.data.value?.items ?? []);
/**
 * The list this grid shows, marked for a site router (`data-eldra-live-list`, WS-2046): it writes the
 * list's price facet into the page in the visitor's currency, so the price filter needs no read.
 */
const liveListMark = computed(() => liveListAttributes(products.data.value?.liveList));
const money = useMoney();
const factText = useFactText();
const shopperCurrency = useStorefront().currency.active;
/**
 * The currency the price filter is in: the shopper's, which the list is read in and its price facet
 * answered in (WS-1956), else the store's. Its fields, chips and default step follow it.
 */
const filterCurrency = computed(() => shopperCurrency.value ?? money.currency.value);
/** Every offered currency and the shopper's, for the cards (WS-1943). */
const cardCurrencies = useProductCardCurrencies();
const total = computed(() => products.data.value?.total ?? 0);
/** The storefront's own description of the scope it answered from — values, labels, swatches and
 *  counts for every group (`CatalogFacets`). `undefined` from a source that cannot describe it. */
const facets = computed(() => products.data.value?.facets);
/**
 * The filter sources **this scope** cannot narrow by, as the storefront declares them
 * (`StorefrontCollectionProducts.unfilterable`) — the platform can count the other collections a
 * collection's products are in without being able to ask for the intersection, so a group fed by
 * real counts can still be a filter that does nothing.
 *
 * Their groups and their chips are both dropped below. Nothing is removed from the request or from
 * the query string: the source may be perfectly filterable in another scope, so a shared link stays
 * meaningful, and the storefront that declared it unfilterable is already the one ignoring it.
 */
const unfilterableSources = computed(() => new Set(products.data.value?.unfilterable ?? []));
/**
 * `configuredSortOptions`, minus whichever of them this scope just declared it cannot honour
 * (`StorefrontCollectionProducts.unsortable`) — the platform gateway reads no sales data to order
 * by, on either of its two scopes, so a shopper picking `best-selling` there would see nothing move
 * and the control would look broken. A plain `computed` reading `products.data.value` straight
 * through, same as `unfilterableSources` above: both sides of a hydration read the *same*,
 * already-settled answer at render time (the "one synchronous turn" the server's render and the
 * client's hydration of it share), so this never disagrees with what either one painted. The demo
 * storefront declares nothing, so Storybook and the sample pages keep every option. This is what
 * the template's own `:options` binds to — `sort`'s own settling above never reads it.
 */
const sortOptions = computed<SelectOption[]>(() => {
  const unsortable = products.data.value?.unsortable;
  if (unsortable === undefined) return configuredSortOptions.value;
  return configuredSortOptions.value.filter((option) => !unsortable.includes(option.value));
});
/**
 * The one correction `configuredSortOptions`'s own settling above could not make, because it
 * cannot know the answer yet: a `sort` already pointed at an id this scope just declared
 * `unsortable` — a URL carrying `?sort=best-selling`, say — falls back here to the first option
 * still offered, the same way an id this grid never configured at all already does. `immediate`,
 * so this is this watch's *own* first, synchronous run (not a later re-trigger of some earlier
 * one), settled the moment `products.data.value` is — which keeps it a no-op, writing nothing and
 * asking nothing again, for every page whose `sort` was never pointed at the one id this matters
 * for in the first place.
 */
watch(
  sortOptions,
  (options) => {
    if (options.some((option) => option.value === sort.value)) return;
    // Nothing left to offer — an author who configured only ids this scope declares unsortable.
    // The control is already hidden (`hasSort`), so the only thing left to get right is the
    // request: clear it rather than keep sending an id the same answer just said cannot be
    // honoured. The configured-list watch above settles its own empty case exactly this way.
    sort.value = options.length > 0 ? options[0]!.value : '';
  },
  { immediate: true }
);
const pending = products.pending;

/** A collection the storefront could only have found by id, and did not — a
 *  picked collection whose draft overlay carries no `slug` yet (`null` data,
 *  rather than a real response with no matching products). In the editor say why
 *  rather than show an empty grid, since publishing is what fixes it; a live
 *  visitor gets the block's own empty state as always. */
const showUnresolvedCollectionHint = computed(
  () =>
    editing.value &&
    selectorNeedsPublish(selected.value) &&
    !pending.value &&
    products.data.value === null
);

/**
 * Loading a *further* page is not the same state as filtering, and neither of them is the same as
 * having nothing at all. **The prerender contract** (`app/storefront/types.ts`) splits the three:
 *
 * - `showSkeletons` — `pending && no data`: the first load of a grid with nothing on screen yet.
 *   Both halves are stated rather than trusting `pending` to imply the second, because a skeleton
 *   drawn over results the visitor can already see is precisely the flash this work removed.
 * - `updating` — a sidebar change waiting out its debounce, or the read it drives already in
 *   flight (`refreshing`) — over results that *are* on screen: a filter, a sort, a page. The old
 *   cards stay exactly where they are and the list pulses between 0.7 and 0.9 opacity, the grid is
 *   marked `aria-busy`, and the count reads "Updating…". This is what used to replace the whole
 *   grid with skeletons.
 * - `loadingMore` — Load more, where "focus stays on the button" (spec Accessibility): every card
 *   stays put, undimmed, the count stays real, and only the button is busy (`LoadMore`'s own
 *   `pending`). It latches on the press and clears when the read answers — off `loading`, not
 *   `pending`, which no longer rises for a read over data the grid already has and would leave the
 *   button spinning for the life of the page.
 */
const loading = products.loading;

/**
 * **Arriving with a query on a prerendered page** (WS-2020). The static HTML is always the
 * unfiltered collection (see `adoptRouteState()`), so a page opened at `?sort=price-asc&price=…`
 * used to paint that list, pulse it, and only then show the one the URL asked for. The page is now
 * marked before it paints (`@eldrajs/theme-core/listing-query`: the head script `theme-nuxt` writes,
 * or Eldra's site router), and while it is the theme's CSS hides the prerendered results under the
 * skeleton this template renders for exactly that (`data-eldra-listing-arrival`, below). Once
 * mounted the block takes the mark and `arriving` keeps the ordinary skeleton up instead, until the
 * read the query asked for has answered.
 *
 * Two ways it ends, and a third that should never be needed:
 *
 * - **The read answers.** The request options have moved off the ones the page was built with and
 *   a fresh answer is in (`data` is a new value and nothing is loading).
 * - **There was nothing to read.** The route has caught up with the URL (Nuxt restores the query
 *   only after hydration) and, a turn later, the request options still have not moved: a key no
 *   facet answers (`?fabric=` on a store with no such option), a `sort` equal to the default.
 * - **A backstop** after `ARRIVAL_BACKSTOP_MS`, so a read that never answers cannot hold the
 *   skeleton forever; the ordinary error and empty states take over from there.
 */
const arrival = useEldraListingArrival();
const ARRIVAL_BACKSTOP_MS = 10_000;
/** False for the server render and the hydrating first render, so both draw the arrival skeleton
 *  the CSS shows only on a marked page; true from mount, when `arriving` takes over. */
const hydrated = ref(false);

/** Whether the route already carries every key the page was marked with. */
function routeCarries(keys: readonly string[]): boolean {
  return keys.every((key) => {
    if (key === 'sort') return route.sort !== null;
    if (key === 'page') return route.page !== 1;
    return route.filters[key] !== undefined;
  });
}

function watchArrival(): void {
  if (!arrival.arriving.value) return;
  const builtOptions = requestOptions.value;
  const builtData = products.data.value;
  const stops: Array<() => void> = [];
  const backstop = setTimeout(finish, ARRIVAL_BACKSTOP_MS);
  function finish(): void {
    clearTimeout(backstop);
    for (const stop of stops) stop();
    arrival.end();
  }
  stops.push(
    watch([requestOptions, products.data, loading], () => {
      if (requestOptions.value === builtOptions) return;
      if (loading.value || products.data.value === builtData) return;
      finish();
    })
  );
  stops.push(
    watch(
      () => routeCarries(arrival.keys.value),
      (carried) => {
        if (!carried) return;
        // A turn later, so `adoptRouteState()` (its own watcher on the same route) has moved
        // whatever request option it was going to.
        setTimeout(() => {
          if (arrival.arriving.value && requestOptions.value === builtOptions) finish();
        }, 0);
      },
      { immediate: true }
    )
  );
}
const hasData = computed(() => products.data.value !== null);
const loadingMore = ref(false);
watch(loading, (value) => {
  if (!value) loadingMore.value = false;
});
const showSkeletons = computed(() => (pending.value && !hasData.value) || arrival.arriving.value);

/**
 * Both "a fresher value is on its way" states, gated identically: the volatile refresh (money and
 * the stock line, re-read a moment after mount) and a whole read in flight over cards already on
 * screen. `useRevalidating` holds both at `false` until after mount, so the browser's first render
 * is the server's — a hydrating page's result is already `loading` with its payload data in
 * place, and reading either flag straight through would paint `aria-busy`, "Updating…" and dimmed
 * cards the server never wrote.
 */
const { any: cardsRevalidating, refreshing } = useRevalidating({
  keys: () => products.revalidating.value,
  refreshing: () =>
    (loading.value && hasData.value && !loadingMore.value) || storefront.currency.pending.value,
});
/**
 * The grid's own "this is about to change" flag: armed the moment a sidebar change is typed or
 * ticked, not only once the debounced read actually goes out — the shopper sees the list is about
 * to move as soon as they touch a control, which is the whole point of showing *something* before
 * the request exists at all. `debounceArmed` is written only by sidebar handlers and is therefore never true
 * during a server render or a hydrating client's first paint, the same way `refreshing` never is.
 *
 * What it draws, and the rules that follow from it:
 *
 * - The card list itself pulses (`UPDATING_PULSE` below) — nothing is drawn **over** it, nothing
 *   is added to the DOM, and nothing moves. The sidebar, the chips, the toolbar and the count are
 *   outside it and stay at full strength: chaining filter changes is the entire point of the
 *   debounce, so the panel has to stay operable and legible while the list is on its way.
 * - The list is marked busy and takes `inert`, so no card can be reached or clicked mid-update,
 *   and the count line — a `role="status"` — is what says "Updating…" in words. There is nothing
 *   to hide from assistive technology, because there is no extra element at all.
 */
const updating = computed(() => debounceArmed.value || refreshing.value);

/**
 * The grid's own "a fresher result is on its way" treatment: its opacity eases between 0.7 and
 * 0.9 and back, continuously, for as long as `updating` holds. Declared in
 * `app/assets/main.css` (`eldra-pulse-soft`) beside the theme's other custom utilities rather
 * than inline, so a customer restyles or removes it in one place.
 *
 * Under `prefers-reduced-motion: reduce` the animation is off and the list holds a steady 0.8
 * instead — still visibly waiting, with nothing moving. The pair is written as one constant
 * because Tailwind scans source text for class names: every class here has to appear literally
 * somewhere in this file for the build to emit it.
 */
const UPDATING_PULSE =
  'animate-eldra-pulse-soft motion-reduce:animate-none motion-reduce:opacity-80';

/**
 * **One visible "this is stale" treatment at a time, never two.** `cardsRevalidating` folds the
 * whole-read `refreshing` *into* its own per-card signal (see `useRevalidating`'s own doc), which
 * is exactly what used to put the dimmed-value-and-spinner treatment on every card during a
 * filter/sort/page read. The grid's own pulse (`updating`, `UPDATING_PULSE`) is the one indicator
 * for that now — dimming every card's two values underneath a pulsing list would double up the
 * same message, and the two dims would multiply — so this masks `cardsRevalidating` back down to
 * the volatile refresh alone (money and the stock line, re-read a moment after mount) whenever
 * `updating` is already showing something. The volatile refresh has nothing to do with `updating`
 * and keeps its own treatment either way.
 */
const showCardRefresh = computed(() => !updating.value && cardsRevalidating.value);
/**
 * The volatile refresh, said once for the whole grid. Each card dims its two values and draws a
 * spinner beside them but passes `announce: false` — a 24-card grid would otherwise hold 48 polite
 * live regions all speaking at once (`@eldrajs/ui`'s `announce` prop) — so this one region is what
 * speaks. The whole-read state has its own words in `countText`, which is why `showCardRefresh`
 * and not `updating` is the condition here.
 */
const announcement = computed(() => (showCardRefresh.value ? t('storefront.updatingValues') : ''));

/**
 * The cards actually rendered. `toProductCardEntries` (`app/storefront/toProductCard.ts`) is the
 * one place a storefront-derived URL is sanitised: it drops an item whose `url` is not a
 * `safeHref` — `ProductCard`'s link is required, so a linkless card does not exist — and reports
 * per card whether the destination routes (`entry.internal`). `items` stays the raw response for
 * the skeleton count and the "shown N of total" line, which are about the request, not the DOM.
 */
const cards = computed(() =>
  toProductCardEntries(items.value, {
    ratio: '4x5',
    minorUnits: money.minor,
    shopperCurrency: shopperCurrency.value,
    fact: factText,
    revalidating: showCardRefresh.value,
  })
);

/** The count of skeleton cards: "the grid shows the same number of Skeleton cards" (spec States →
 *  Loading), which on the very first load — nothing on screen yet — is the page size. */
const lastItemCount = ref(0);
watch(
  items,
  (value) => {
    if (value.length > 0) lastItemCount.value = value.length;
  },
  { immediate: true }
);
const skeletonCount = computed(() =>
  lastItemCount.value > 0 ? lastItemCount.value : pageSize.value
);

// ---------------------------------------------------------------------------------------------
// Filter groups
// ---------------------------------------------------------------------------------------------

/**
 * A facet's title and hidden `<legend>` — one string, now that `FilterFacet.label` is both (the
 * package draws no separate hidden legend any more).
 *
 * The four fixed sources are the theme's own words. An option's is **the store's**: the facet's own
 * `name` for that key, which is the only place a merchant's "Fabric" exists — with the two keys this
 * theme does have strings for (`size`, `colour`) still preferred, so a store using the ordinary keys
 * reads a translated facet title rather than a raw store string, and so the Icelandic site says
 * "Stærð". A key with no facet name and no string of this theme's falls back to the key itself, which
 * is at least the merchant's own word. A toggle source never reaches here — it is folded into the
 * `availability` facet, which keeps its own label.
 */
function defaultFacetLabel(source: FilterSource, names: ReadonlyMap<string, string>): string {
  if (source === 'price') return t('grid.price');
  if (source === 'category') return t('grid.legendCategory');
  if (source === 'collection') return t('grid.legendCollection');
  if (source === 'availability') return t('grid.legendAvailability');
  const key = optionKeyOf(source);
  if (key === 'size') return t('grid.legendSize');
  if (key === 'colour') return t('grid.legendColour');
  return names.get(key ?? rangeKeyOf(source) ?? '') ?? key ?? source;
}

/** The combined `availability` facet's own values' names: the facets carry counts, never labels —
 *  "In stock only" is the one switch row the theme names itself (spec → Variants, `toggle` facet). */
const availabilityLabels = computed(() => ({
  inStock: t('grid.availabilityInStock'),
  outOfStock: t('grid.availabilityOutOfStock'),
}));

/** The destination of the Size facet's "Size guide" link, resolved from the block's own `link`
 *  field through the theme's link resolver — a plain URL, or `undefined` with nothing to link to. */
const resolveLink = useEldraLink();
const sizeGuideLink = computed(() => resolveLink(data.value.sizeGuideHref));
const sizeGuideHref = computed(() => safeHref(sizeGuideLink.value?.href) ?? undefined);

/** The Colour facet's own layout: swatch rows (the default) or a swatch grid — the block's
 *  `colourLayout` field, top-level per the component's own storage rule (a child under an existing
 *  `filters[]` item would force a version bump that retires every author's configured list). */
const colourLayout = computed<FilterFacetLayout>(() =>
  data.value.colourLayout === 'grid' ? 'grid' : 'list'
);

/**
 * The span the price control works across: **the catalogue's own bounds**, from the facets (spec:
 * "not 0 and a round number"), which are counted with every filter *except* price applied and so
 * stay still while the shopper drags.
 *
 * The fallback, for a storefront that answers no facets, is the span of the loaded products — and
 * that one does move, because narrowing the price narrows the products. `widenPriceSpan` keeps the
 * widest span seen for this collection, so the track cannot ratchet shut around the thumbs; it is
 * dropped when the collection changes, since the next one's prices are its own.
 */
const facetPriceSpan = computed<PriceSpan | null>(() => facets.value?.price ?? null);
const loadedPriceSpan = ref<PriceSpan | null>(null);
// `immediate`, because the facets can arrive *with* the products and already have no span of their
// own: the platform omits `price` when the scope minus the price filter holds nothing, and a
// prerendered page hands this block its answer before the first render. Waiting for a change left
// the fallback unset and the control spanning 0 to 0.
watch(
  [facetPriceSpan, items],
  ([facet, loaded]) => {
    if (facet !== null) {
      loadedPriceSpan.value = null;
      return;
    }
    loadedPriceSpan.value = widenPriceSpan(loadedPriceSpan.value, priceSpanOf(loaded));
  },
  { immediate: true }
);
watch(selected, () => {
  loadedPriceSpan.value = null;
});
const EMPTY_SPAN: PriceSpan = { min: 0, max: 0 };
/**
 * The price slider's step: the author's `priceStep`, else one unit of the store currency (ISK 100,
 * USD 1 — `defaultPriceStep`), narrowed to a step this catalogue's own span can actually hold
 * (`fitPriceStep`). A non-positive or non-integer field value is no step at all, so it falls back
 * rather than handing the slider a grid it cannot land on.
 */
/**
 * The price group's control: the range slider (the default), or its two typed fields alone — what
 * a store whose prices sit in a few tight clusters a track cannot separate sets.
 *
 * A block-level field rather than one on the `filters[]` row it describes, even though it is about
 * the price group: a new child under an existing list item is a storage-shape change to the
 * scanner (`storageCompatible` compares a list item's children by count and id, so it cannot tell
 * an addition from a replacement), and the version bump it demands makes Core retire every
 * author's configured `filters` list. A top-level addition costs nothing — and there is one price
 * group at most, so the two shapes say the same thing.
 */
const priceSlider = computed(() => data.value.priceSlider !== false);

/**
 * **Everything the filter panel derives from one facets answer**, as a function of three inputs: the
 * facets, the selection they are shown under, and the price range held beside it. Called twice — the
 * applied view (`filterFacets`, the sidebar and the chips) and the drawer's own view over the
 * pending read's facets and the pending selection (`drawerView`) — because the drawer's panel has to
 * describe *its* selection, not the page's: unticking the one filter that narrowed the page to
 * nothing else must bring the groups that filter had hidden back while the drawer is still open.
 *
 * `expandedFilterRows` is the author's rows expanded into rendered sources, which is the whole of
 * what `options` means: in its place, one `option:<key>` row per option key the facets answer, in
 * the facets' order, carrying no label of its own (the group then takes the store's own name for
 * that key). A key an explicit `option:<key>` row already names is **not** expanded again: that row
 * wins, wherever the author put it. So "Size first, then whatever else this store sells by" is two
 * rows, and the common case — "every option, in the store's order" — is one.
 *
 * `filterFacets` is **the one call into the adapter**: `buildFilterFacets` (`parts/groups.ts`) turns
 * those rows and the facets into the `FilterFacet[]` `FilterPanel` draws — a source this scope cannot
 * narrow by, or one with nothing to offer, is dropped there. A range with fewer than two distinct
 * values is still included: the package's own `renderableFacets` drops it.
 */
function facetViewFor(
  facetsOf: () => CatalogFacets | undefined,
  selectionOf: () => FilterSelection,
  rangeOf: () => PriceRange
) {
  /** Each option key's own display name, as the storefront's facets report it. */
  const optionNames = computed(
    () =>
      new Map([
        ...(facetsOf()?.options ?? []).map((option) => [option.key, option.name] as const),
        ...(facetsOf()?.ranges ?? []).map((range) => [range.key, range.label] as const),
      ])
  );

  const priceSpan = computed<PriceSpan>(() =>
    spanWithRange(facetsOf()?.price ?? loadedPriceSpan.value ?? EMPTY_SPAN, rangeOf())
  );

  /**
   * The price slider's step: the author's `priceStep`, else one unit of the store currency (ISK 100,
   * USD 1 — `defaultPriceStep`), narrowed to a step this catalogue's own span can actually hold
   * (`fitPriceStep`). A non-positive or non-integer field value is no step at all, so it falls back
   * rather than handing the slider a grid it cannot land on.
   */
  const priceStep = computed(() => {
    const own = data.value.priceStep;
    // The author's step is in the store's own currency; in another one it falls back (WS-1956).
    const inOwnCurrency = storefront.currency.requested.value === undefined;
    if (inOwnCurrency && typeof own === 'number' && Number.isFinite(own) && own > 0) return own;
    return fitPriceStep(defaultPriceStep(filterCurrency.value), priceSpan.value);
  });

  const expandedFilterRows = computed<Array<FilterField & { source: FilterSource }>>(() => {
    const explicitKeys = new Set(
      filterFields.value.map((row) => optionKeyOf(row.source)).filter((key) => key !== null)
    );
    const out: Array<FilterField & { source: FilterSource }> = [];
    for (const row of filterFields.value) {
      if (row.source !== 'options') {
        out.push({ ...row, source: row.source });
        continue;
      }
      // The facets' own keys, in the facets' order — plus any key the shopper already has a filter on
      // that the facets have stopped naming. That second half is the standing rule that a group
      // carrying a selection is never dropped out from under an applied filter: facets are computed
      // over the current result set on most backends, so a narrowing filter can remove the very family
      // it was set in, and a group that vanished would leave the shopper no control to undo it.
      for (const key of [
        ...(facetsOf()?.options ?? []).map((option) => option.key),
        ...Object.keys(selectionOf()).map(optionKeyOf),
      ]
        .map(usableOptionKey)
        .filter((key): key is string => key !== null)) {
        if (explicitKeys.has(key) || out.some((done) => done.source === optionSourceFor(key))) {
          continue;
        }
        out.push({ ...row, label: undefined, source: optionSourceFor(key) });
      }
      for (const { key } of facetsOf()?.ranges ?? []) {
        out.push({ ...row, label: undefined, source: rangeSourceFor(key) });
      }
    }
    return out;
  });

  const filterFacets = computed<FilterFacet[]>(() =>
    buildFilterFacets(expandedFilterRows.value, {
      facets: facetsOf(),
      selection: selectionOf(),
      availability: availabilityLabels.value,
      categoryScopeSlug: categoryScopeSlug.value,
      unfilterable: unfilterableSources.value,
      labelFor: (source) => defaultFacetLabel(source, optionNames.value),
      colourLayout: colourLayout.value,
      sizeGuideHref: sizeGuideHref.value,
      price: {
        min: priceSpan.value.min,
        max: priceSpan.value.max,
        step: priceStep.value,
        slider: priceSlider.value,
        currency: money.currency.value !== undefined,
        ...(facetsOf()?.price?.histogram ? { histogram: facetsOf()!.price!.histogram } : {}),
      },
    })
  );

  /** Every rendered source's own `FilterSource`, by the `FilterFacet.id` the panel uses — the reverse
   *  of `queryKeyFor`, for translating the panel's own selection back into the block's internal one
   *  (`applyPanelSelection`, called from `onPanelChange`/`onPendingPanelChange`). */
  const sourceMap = computed(() => facetSourceMap(expandedFilterRows.value));

  /** This view's toggle keys (`facets.toggles[]`), so `applyPanelSelection` can tell a known
   *  toggle apart from an unknown `availability` array member (a stale value nothing lists any more). */
  const toggleKeySet = computed(
    () => new Set((facetsOf()?.toggles ?? []).map((toggle) => toggle.key))
  );

  return {
    optionNames,
    priceSpan,
    priceStep,
    expandedFilterRows,
    filterFacets,
    sourceMap,
    toggleKeySet,
  };
}

const { priceSpan, filterFacets, sourceMap, toggleKeySet } = facetViewFor(
  () => facets.value,
  () => selection.value,
  () => ({ min: priceMin.value, max: priceMax.value })
);

/** The sidebar panel's own live (applied) selection, keyed by facet id. One-way: the panel is
 *  controlled from this, and every change it reports comes back through `onPanelChange`. */
const panelSelection = computed<UiFilterSelection>(() =>
  panelSelectionFor(
    selection.value,
    { min: priceMin.value, max: priceMax.value },
    priceSpan.value,
    facets.value?.ranges
  )
);

/** The drawer panel's own pending copy of the same view. */
const pendingPanelSelection = computed<UiFilterSelection>(() =>
  panelSelectionFor(
    pendingSelection.value,
    { min: pendingMin.value, max: pendingMax.value },
    drawerView.priceSpan.value,
    drawerFacets.value?.ranges
  )
);

/**
 * The Filter button's own badge count: every applied value (`@eldrajs/ui`'s own `appliedFilters`,
 * which already excludes a range — a span has no one value a chip could take off) plus one more if
 * the price range is set, which the button's own count has always included.
 */
const activeCount = computed(
  () =>
    appliedFilters(filterFacets.value, panelSelection.value).length +
    (priceMin.value !== '' || priceMax.value !== '' ? 1 : 0) +
    (facets.value?.ranges ?? []).filter(({ key }) => panelSelection.value[key] !== undefined).length
);

/**
 * The empty-results advice: the author's own `emptyText`, then a sentence naming what is actually
 * filtered ("Nothing in Oat, size M is in stock right now.", spec States → Empty results). The
 * value labels, not the chip labels — the sentence reads as prose, not as a list of facet titles.
 * `appliedFilters` already excludes the price range, same as this sentence always has.
 */
const emptyTitle = computed(() => authorText(data.value.emptyTitle) || t('grid.noResultsTitle'));
const emptyText = computed(() => {
  const own = authorText(data.value.emptyText);
  const labels = appliedFilters(filterFacets.value, panelSelection.value).map(
    (filter) => filter.label
  );
  const named = labels.length > 0 ? t('grid.nothingIn', { filters: labels.join(', ') }) : '';
  return [own, named].filter((part) => part !== '').join(' ');
});

// ---------------------------------------------------------------------------------------------
// Writing the state out, and the result count
// ---------------------------------------------------------------------------------------------

/**
 * The block's state as query keys, handed to the page through the one writer a block may call.
 * `null` clears a key; `page` is always cleared, because any filter, sort or column change starts
 * the results over (`load-more`'s own window is reset beside it).
 */
/**
 * The URL, read back into the block's own state — after mount, and on every later change.
 *
 * Three moves change the query without the block doing it: the browser's Back/Forward buttons, a
 * link to the same collection with a different filter, and — the one that made the deployed site's
 * filters inert — **arriving with a query on a prerendered page**. Nuxt hydrates a prerendered
 * route under the *payload's* path, query and all stripped, and only restores the real URL once
 * the app's `<Suspense>` has resolved (`hasDeferredRoute` in its router plugin). So
 * `?price=50-150` simply is not in the route while the block is being built: seeding
 * once left the inputs blank, the request unfiltered and the grid showing everything, under chips
 * and a URL that said otherwise.
 *
 * Adopting it after mount rather than during setup is also what keeps the first paint the server's:
 * the static HTML is the unfiltered collection, the client renders exactly that, and the filtered
 * read goes out afterwards — a transition, not a hydration mismatch.
 *
 * Every assignment is guarded by an equality check, so the block's own `publishState()` round-trip
 * (write the URL → the route changes → this reads it back) settles instead of re-requesting.
 */
function adoptRouteState(): void {
  // Tracked explicitly rather than inferred from `appliedFilters`' own reference stability: by the
  // time this watcher runs, `selection`/price may already carry a *sidebar* change this same tick
  // (`onPanelChange` writes them before `publishState()` echoes them into the route that wakes
  // this up) — and `flushFilterDebounce()` below must not fire for that round-trip, or it undoes
  // the arm that very same change just made for a reason this function had nothing to do with.
  let changed = false;
  const next = filterSelectionFromRoute(
    readableOptionKeys(selection.value),
    [...toggleKeySet.value],
    readableRangeKeys(selection.value)
  );
  if (!sameSelection(next, selection.value)) {
    selection.value = next;
    changed = true;
  }
  const range = routePriceRange();
  if (range.min !== priceMin.value) {
    priceMin.value = range.min;
    changed = true;
  }
  if (range.max !== priceMax.value) {
    priceMax.value = range.max;
    changed = true;
  }
  if (
    route.sort !== null &&
    route.sort !== sort.value &&
    sortOptions.value.some((option) => option.value === route.sort)
  ) {
    sort.value = route.sort;
  }
  if (
    route.columns !== null &&
    route.columns !== columnsChoice.value &&
    COLUMN_CHOICES.includes(route.columns)
  ) {
    columnsChoice.value = route.columns;
  }
  // A query the block did not write (Back/Forward, a shared link, the first adopt on mount)
  // applies at once — it is not the sidebar's own live path, so it owes nothing to
  // `FILTER_DEBOUNCE_MS`. Only when *this* function actually changed the applied selection or
  // price: the block's own `publishState()` round-trip changes neither (the guards above already
  // settle it instead of re-requesting), so it never manufactures a request nothing asked for —
  // and, just as importantly, never flushes a debounce some other change armed a moment earlier.
  if (changed) flushFilterDebounce();
}

/** Two selections holding the same values for the same sources, order included. */
function sameSelection(a: FilterSelection, b: FilterSelection): boolean {
  const sources = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<FilterSource>;
  for (const source of sources) {
    const left = a[source] ?? [];
    const right = b[source] ?? [];
    if (left.length !== right.length) return false;
    if (left.some((value, index) => value !== right[index])) return false;
  }
  return true;
}

onMounted(() => {
  hydrated.value = true;
  watchArrival();
  adoptRouteState();
  // The facets are in there because they are what makes an option key *readable* at all
  // (`readableOptionKeys`): a shared `?fabric=linen` can only be adopted once the store has said it
  // has a `fabric` option, which is the first read answering.
  watch(() => [route.filters, route.sort, route.columns, facets.value], adoptRouteState, {
    deep: true,
  });
  // A price range is in the currency it was chosen in (WS-1956): when the shopper's currency
  // changes, the range would be a wrong number in the new one, so it is cleared.
  watch(
    () => storefront.currency.active.value,
    (now, before) => {
      if (before !== undefined && now !== before && route.filters.price !== undefined) {
        route.setQuery({ price: null });
      }
    }
  );
});

function publishState(): void {
  pagesLoaded.value = 1;
  const patch: Record<string, string | string[] | null> = {
    page: null,
    sort: sort.value === '' ? null : sort.value,
    columns: columnsChoice.value,
    price: formatPriceRange({ min: priceMin.value, max: priceMax.value }),
  };
  // Every source, selected or not: a key the shopper has just emptied has to be cleared, which a
  // patch built only from what is selected would leave in the URL for ever. The option keys come
  // from everything the block knows of — the author's rows, the facets, and the selection itself, so
  // a key the store has since stopped offering can still be cleared rather than sticking for ever.
  //
  // **Every one of those three goes through `usableOptionKey` first**, and this is the place it
  // matters most: a source whose query key belongs to something else would be *written* here, after
  // the four keys above, so it lands last and wins. A store with an option keyed `sort` stripped the
  // shopper's sort out of the URL on every state write; one keyed `category` cleared the category
  // they had just ticked, which `adoptRouteState` then read back as absent, reverting the tick on
  // screen. Refusing the key in the three places it is *read* was not enough — the patch is where the
  // damage was.
  const sources = new Set<FilterSource>();
  const add = (source: FilterSource): void => {
    const key = optionKeyOf(source);
    if (key !== null && usableOptionKey(key) === null) return;
    sources.add(source);
  };
  for (const source of managedSources(
    readableOptionKeys(selection.value),
    [...toggleKeySet.value],
    readableRangeKeys(selection.value)
  )) {
    add(source);
  }
  for (const option of facets.value?.options ?? []) add(optionSourceFor(option.key));
  for (const toggle of facets.value?.toggles ?? []) add(toggleSourceFor(toggle.key));
  for (const source of Object.keys(selection.value)) {
    if (isFilterSource(source)) add(source);
  }
  for (const source of sources) {
    // By its **query key**, not by the source: the price range is already in the patch above as one
    // `<min>-<max>` string, and nothing may overwrite it with a selection list.
    if (queryKeyFor(source) === 'price') continue;
    patch[queryKeyFor(source)] = selection.value[source] ?? null;
  }
  route.setQuery(patch);
}

/** The count's number on its own, for the filter bar's bold "**N** products" — `null` whenever
 *  `countText` says something else (updating, or the singular, which has no number slot). */
const barCountNumber = computed<string | null>(() =>
  showSkeletons.value || updating.value || total.value === 1 ? null : String(total.value)
);
/** The design's paging row (`.nw-loadmore`): the status at body size, and its large outline
 *  button — 3rem tall, as the design draws it, not the theme's 3.25rem `control-h-lg`. */
const LOAD_MORE_CLASSES = {
  status: 'text-body',
  button: 'h-12 px-6 text-button-lg',
};

const countText = computed(() => {
  if (showSkeletons.value || updating.value) return t('grid.updating');
  if (total.value === 1) return t('grid.oneProduct');
  return t('grid.nProducts', { count: total.value });
});

const countEl = ref<HTMLElement | null>(null);
/** The sidebar and drawer `FilterPanel` instances, for `focusChip`/`focusTitle` after a chip is
 *  removed from inside either one (`onPanelRemove`/`onPendingPanelRemove`). */
const sidebarPanelEl = ref<InstanceType<typeof FilterPanel> | null>(null);
const drawerPanelEl = ref<InstanceType<typeof FilterPanel> | null>(null);
function focusCount(): void {
  countEl.value?.focus();
}

/**
 * The applied filters just before the panel's own `change` handler ran — read at the top of
 * `onPanelChange`/`onPendingPanelChange`, before either mutates `selection`/`pendingSelection`, so
 * `onPanelRemove`/`onPendingPanelRemove` can still find the removed chip's own index a moment
 * later: the panel reports `change` and then `remove` synchronously in that order (`FilterPanel`'s
 * own `onRemoveChip`), so by the time `remove` arrives the state is already the *post*-removal one
 * and the chip is gone from it. Mirrors the pre-panel code's own `chips.value.findIndex(...)` — an
 * index taken before the mutation, clamped into the list that remains after it.
 */
let lastSidebarChips: ReturnType<typeof appliedFilters> = [];
let lastPendingChips: ReturnType<typeof appliedFilters> = [];

// ---------------------------------------------------------------------------------------------
// Applying a change
// ---------------------------------------------------------------------------------------------

/**
 * The sidebar's own live path: the visible selection, the applied chips and the URL all move at
 * once, but the read this drives waits out `FILTER_DEBOUNCE_MS` so a run of ticks reaches the
 * storefront as the one request the shopper's last tick deserves. **Armed first**, before anything
 * moves: `publishState()` resets the page window in the same turn, and that is one of the read's
 * own inputs — arming afterwards would let it through on its own.
 *
 * One handler for every kind of change the panel reports (a checkbox, a switch, a committed range,
 * a typed field, **Clear all**, a removed chip) — unlike the pre-panel code's separate
 * `onToggle`/`onRange`, because the panel always reports the *whole* resulting selection rather
 * than one value at a time, so there is nothing left to apply incrementally.
 */
function onPanelChange(next: UiFilterSelection): void {
  lastSidebarChips = appliedFilters(filterFacets.value, panelSelection.value);
  armFilterDebounce();
  const applied = applyPanelSelection(next, {
    sources: sourceMap.value,
    toggleKeys: toggleKeySet.value,
    ranges: facets.value?.ranges,
    priceSpan: priceSpan.value,
    appliedPrice: { min: priceMin.value, max: priceMax.value },
  });
  selection.value = applied.selection;
  priceMin.value = applied.price.min;
  priceMax.value = applied.price.max;
  publishState();
}

/**
 * **Clear all**, fired right after `onPanelChange` already ran for the same click (the panel
 * always emits `change` before `clear`). That first `publishState()` call can still read stale
 * facets: `requestOptions` is the sidebar's own debounced mirror, so a family a filter had just
 * narrowed away (no `colour` option, say) has not come back into the unfiltered facets yet, which
 * means `readableOptionKeys` cannot yet call it readable — so `publishState()`'s own patch never
 * clears that query key, leaving the old selection to round-trip straight back in through
 * `adoptRouteState()`. Flushing the debounce brings `facets.value` back in step *before*
 * publishing again, which is what actually clears every query key — the same ordering `onSort`'s
 * own comment explains at length, needed here because Clear all is the one path that both empties
 * the selection and needs that fresher read to publish correctly.
 */
function onPanelClear(): void {
  flushFilterDebounce();
  publishState();
}
/** Sort applies at once and flushes any sidebar change still waiting out its debounce, so the one
 *  request this triggers carries both. Flushed *before* `publishState()`, not after: that call
 *  reads `facets.value` (through `readableOptionKeys`) to decide which option keys its patch
 *  clears, and a flush is what brings the facets back in step with whatever selection is actually
 *  applied — reading them stale very nearly left a cleared filter's own query key uncleared, since
 *  a facet family a filtered answer had dropped was not yet back in the "readable" set. */
function onSort(value: string): void {
  sort.value = value;
  flushFilterDebounce();
  publishState();
}
/** Columns is layout, not a request parameter — flushed anyway, so a shopper who was mid-filter
 *  when they changed it is not left waiting on a debounce window they have moved past.
 *
 *  Flushed **last** here, unlike `onSort`: the flush assigns the mirror synchronously, so anything
 *  that changes a request input *after* it queues the mirror's own watcher behind the result's and
 *  the read goes out twice — once on the half-applied value, once on the final one. `onSort` is
 *  safe because `sort.value` is itself a request input and moves first; this handler's own write is
 *  layout only, and the request input it touches is `publishState()`'s page-window reset. It owes
 *  nothing to `onSort`'s facets ordering either, because it changes no filter: `publishState()`
 *  reads the facets to decide which filter query keys to clear, and there is nothing here to
 *  clear. */
function onColumns(value: string): void {
  columnsChoice.value = value;
  publishState();
  flushFilterDebounce();
}

/** Spec Acceptance: "after Clear all, [focus lands] on the count." The sidebar panel's own head
 *  draws **Clear all** and moves focus to its own title itself (spec → Behaviour), which is a
 *  sensible place to land right beside the button that was pressed — this is only the empty
 *  state's own **Clear filters** button, a block-drawn control the panel knows nothing about, so
 *  it still has to clear and focus by hand. */
async function onClearAll(): Promise<void> {
  selection.value = {};
  priceMin.value = '';
  priceMax.value = '';
  flushFilterDebounce();
  publishState();
  await nextTick();
  focusCount();
}

/**
 * `FilterPanel.focusChip(index)` reads its own `chipEls` ref array, which a shrinking `v-for` does
 * not always re-populate at the chip's *new* index in time for the same tick this fires in (the
 * surviving chip's remove button keeps its DOM node across the removal, but the ref callback that
 * records it under the new index is not guaranteed to have run yet). Querying the panel's own root
 * for the Nth remove button in document order is exactly what a shopper's or a screen reader's own
 * next stop would be, and does not depend on that internal bookkeeping.
 */
function focusNthRemoveButton(
  panel: InstanceType<typeof FilterPanel> | Element | null,
  index: number
): void {
  const root = panel instanceof Element ? panel : (panel as { $el?: Element } | null)?.$el;
  const button = root?.querySelectorAll('[data-part="removeButton"]')[index];
  (button as HTMLElement | undefined)?.focus();
}

/**
 * Spec Acceptance: "After removing a chip, focus lands on the next chip or on the count." Applies
 * at once, the same as Clear all (`onPanelClear`) and for the same reason: `onPanelChange` has
 * already run for this same click and may have published over stale facets, so this flushes and
 * republishes before working out where focus goes — the one thing the panel cannot do itself.
 */
async function onPanelRemove(removal: { facetId: string; value: string }): Promise<void> {
  const index = lastSidebarChips.findIndex(
    (chip) => chip.facetId === removal.facetId && chip.value === removal.value
  );
  flushFilterDebounce();
  publishState();
  await nextTick();
  const remaining = appliedFilters(filterFacets.value, panelSelection.value);
  if (remaining.length === 0 || index < 0) {
    focusCount();
    return;
  }
  focusNthRemoveButton(
    isBar.value ? barTagsEl.value : sidebarPanelEl.value,
    Math.min(index, remaining.length - 1)
  );
}

// ---------------------------------------------------------------------------------------------
// The filter bar (`filter-bar` only)
// ---------------------------------------------------------------------------------------------

/** The bar's applied-filter tags, for `onPanelRemove`'s "focus the next tag" rule. */
const barTagsEl = ref<HTMLElement | null>(null);

/** The applied values as tags — `@eldrajs/ui`'s own `appliedFilters`, the same list the sidebar
 *  panel's chips are drawn from, so a range contributes none here either. */
const barTags = computed(() => appliedFilters(filterFacets.value, panelSelection.value));

/** On/off groups (availability and the store's own toggles) are pressed chips in the bar itself;
 *  every other group opens its own popover. */
const barToggleFacets = computed(() =>
  filterFacets.value.filter((facet) => facet.type === 'toggle')
);
const barPopoverFacets = computed(() =>
  filterFacets.value.filter((facet) => facet.type !== 'toggle')
);

/** A popover holds one group, open: the facet's own "Start closed" belongs to a list of groups,
 *  and a popover the shopper just asked for showing a collapsed group would be one click too many. */
function popoverFacets(facet: FilterFacet): FilterFacet[] {
  return [{ ...facet, collapsed: false }];
}

function selectedIn(facetId: string): string[] {
  const value = panelSelection.value[facetId];
  return Array.isArray(value) && typeof value[0] !== 'number' ? (value as string[]) : [];
}

/** The digit beside a chip: checked values, or 1 for a price range away from its limits. */
function barCount(facet: FilterFacet): number {
  if (facet.type === 'range') return panelSelection.value[facet.id] === undefined ? 0 : 1;
  return selectedIn(facet.id).length;
}

function isBarValuePressed(facetId: string, value: string): boolean {
  return selectedIn(facetId).includes(value);
}

/** A pressed chip is one checkbox of its group: the whole resulting selection goes through the
 *  sidebar's live path, as the panel's own `change` does. */
function toggleBarValue(facetId: string, value: string): void {
  const current = selectedIn(facetId);
  const nextValues = current.includes(value)
    ? current.filter((entry) => entry !== value)
    : [...current, value];
  const next: UiFilterSelection = { ...panelSelection.value };
  if (nextValues.length > 0) next[facetId] = nextValues;
  else delete next[facetId];
  onPanelChange(next);
}

/** A tag's remove button: the panel's own chip removal, replayed — `change` with the value gone,
 *  then `remove`, which flushes and moves focus to the next tag or the count. */
function removeBarTag(tag: { facetId: string; value: string }): void {
  const nextValues = selectedIn(tag.facetId).filter((entry) => entry !== tag.value);
  const next: UiFilterSelection = { ...panelSelection.value };
  if (nextValues.length > 0) next[tag.facetId] = nextValues;
  else delete next[tag.facetId];
  onPanelChange(next);
  void onPanelRemove({ facetId: tag.facetId, value: tag.value });
}

function barTagMessages(tag: { facetLabel: string; label: string }): Partial<UiMessages> {
  return {
    removeTag: () => filterPanelMessages.value.filterPanelRemoveFilter(tag.facetLabel, tag.label),
  };
}

/** The Northwind chip: outlined, 2.5rem, filled with `text` while pressed or open. Exclusive
 *  branches, so no class is ever overridden by another on the same element. */
const BAR_CHIP_BASE =
  'eldra-focus inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap ' +
  'rounded-full border px-4 text-[0.9375rem] font-medium motion-safe:transition-colors ' +
  'motion-safe:duration-fast disabled:cursor-not-allowed disabled:opacity-50';
const BAR_CHIP_ON = `${BAR_CHIP_BASE} bg-text text-background border-text`;
const BAR_CHIP_OFF = `${BAR_CHIP_BASE} border-border-strong text-text hover:bg-surface`;
/** The bar's sort below 64rem: a pill the height and outline of the filter chips beside it. */
const SORT_SELECT_CLASSES = {
  trigger:
    '@max-content:min-h-10 @max-content:h-10 @max-content:rounded-full @max-content:border-border-strong @max-content:ps-3.5 @max-content:pe-3 @max-content:text-[0.9375rem] @max-content:font-medium',
  leadingIcon: '@content:hidden',
};
/** A dropdown's inset, the same as the header's pickers: the rows' own gutter does the rest. */
const BAR_POPOVER_CLASSES = {
  panel: 'w-[20rem] max-w-[calc(100vw-2rem)] max-h-[min(30rem,70vh)] overflow-y-auto p-2',
};
/**
 * The chip already says which group this is, so the group's own disclosure row is not drawn: it
 * only repeated the chip's word above the values, with a chevron that collapsed the whole popover
 * to nothing. The values keep their name through the body's `<legend>` and the popover's
 * `aria-label`. The count sits a step in from the row's end, where the row's hover fill would
 * otherwise crowd it.
 */
const BAR_PANEL_CLASSES = {
  group: 'border-0',
  trigger: 'hidden',
  body: 'px-2 py-0',
  count: 'pe-1',
  foot: 'hidden',
};

/** Widen the window first, resolve an armed sidebar wait second — the ordering `onColumns` explains
 *  at length. Flushing first assigned the mirror on the old window, and the wider one that followed
 *  queued the mirror behind the result's own watcher: two reads for one press, the first of them
 *  for a window the press had already replaced. */
function onLoadMore(): void {
  loadingMore.value = true;
  pagesLoaded.value += 1;
  flushFilterDebounce();
}

// ---------------------------------------------------------------------------------------------
// The drawer
// ---------------------------------------------------------------------------------------------

const drawerOpen = ref(false);
/** Latches on the first open, so the pending-count request below is never made on a page where
 *  nobody opened the drawer. */
const drawerUsed = ref(false);
const pendingSelection = ref<FilterSelection>({});
const pendingMin = ref('');
const pendingMax = ref('');

const pendingSelected = computed(() => (drawerUsed.value ? selected.value : null));
const pendingFilters = computed(() =>
  requestFiltersFor(pendingSelection.value, pendingMin.value, pendingMax.value)
);
/** The pending count read's own debounced echo of `pendingFilters` — the same
 *  `FILTER_DEBOUNCE_MS` window the sidebar's live path waits out, so a shopper ticking several
 *  boxes inside the drawer sends the pending-count request once rather than once per tick. */
const debouncedPendingFilters = ref(pendingFilters.value);
let pendingDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function armPendingDebounce(): void {
  if (pendingDebounceTimer !== null) clearTimeout(pendingDebounceTimer);
  pendingDebounceTimer = setTimeout(() => {
    pendingDebounceTimer = null;
    debouncedPendingFilters.value = pendingFilters.value;
  }, FILTER_DEBOUNCE_MS);
}
/** Resolves an armed pending wait at once — opening the drawer fresh and Clear all inside it both
 *  call this rather than leaving the count to catch up on its own after a window nobody is
 *  chaining into. */
function flushPendingDebounce(): void {
  if (pendingDebounceTimer !== null) {
    clearTimeout(pendingDebounceTimer);
    pendingDebounceTimer = null;
  }
  debouncedPendingFilters.value = pendingFilters.value;
}

const pendingOptions = computed(() => ({
  page: 1,
  pageSize: 1,
  sort: sort.value === '' ? undefined : sort.value,
  filters: debouncedPendingFilters.value,
  ...categoryScopeOption.value,
}));
// The catalogue-wide read is gated the same way the collection one is by `pendingSelected`: nothing
// until the drawer is first opened (WS-1588).
const pendingCatalogueOptions = computed(() => (drawerUsed.value ? pendingOptions.value : null));
const pendingProducts = storeWideScope.value
  ? storefront.catalog.products(pendingCatalogueOptions)
  : storefront.catalog.collectionProducts(pendingSelected, pendingOptions);
const pendingTotal = computed(() => pendingProducts.data.value?.total ?? total.value);

/**
 * The facets the drawer panel draws from: the pending read's, so the groups follow the *pending*
 * selection (untick the filter that narrowed the page and the groups it hid come back before
 * "Show N products" is pressed). Only an answered, settled read counts — a read in flight keeps the
 * last answer rather than flashing back to the applied facets between two ticks — and until the
 * first one lands, or after a reopen that changes the filters, the applied facets stand in so the
 * panel is never empty.
 */
const settledPendingFacets = ref<CatalogFacets | undefined>();
watch([pendingProducts.data, pendingProducts.loading], ([answer, loading]) => {
  if (drawerUsed.value && !loading && answer) settledPendingFacets.value = answer.facets;
});
const drawerFacets = computed(() => settledPendingFacets.value ?? facets.value);
const drawerView = facetViewFor(
  () => drawerFacets.value,
  () => pendingSelection.value,
  () => ({ min: pendingMin.value, max: pendingMax.value })
);

function openDrawer(): void {
  const before = JSON.stringify(debouncedPendingFilters.value);
  pendingSelection.value = { ...selection.value };
  pendingMin.value = priceMin.value;
  pendingMax.value = priceMax.value;
  drawerUsed.value = true;
  drawerOpen.value = true;
  flushPendingDebounce();
  // Reopened over different filters than the last answer was for: it describes another selection.
  if (JSON.stringify(debouncedPendingFilters.value) !== before)
    settledPendingFacets.value = undefined;
}
/** The drawer's own path: every kind of change the panel reports, applied to the *pending* copy —
 *  nothing here reaches the page until `applyPending()`. */
function onPendingPanelChange(next: UiFilterSelection): void {
  lastPendingChips = appliedFilters(drawerView.filterFacets.value, pendingPanelSelection.value);
  const applied = applyPanelSelection(next, {
    sources: drawerView.sourceMap.value,
    toggleKeys: drawerView.toggleKeySet.value,
    ranges: drawerFacets.value?.ranges,
    priceSpan: drawerView.priceSpan.value,
    appliedPrice: { min: pendingMin.value, max: pendingMax.value },
  });
  pendingSelection.value = applied.selection;
  pendingMin.value = applied.price.min;
  pendingMax.value = applied.price.max;
  armPendingDebounce();
}

/**
 * The same focus contract as `onPanelRemove`, for a chip removed from inside the drawer — with
 * nothing left, there is no count to fall back to inside a dialog, so focus is left where the
 * browser already puts it (the dialog itself, never outside it, because `Drawer` is a true modal).
 */
async function onPendingPanelRemove(removal: { facetId: string; value: string }): Promise<void> {
  const index = lastPendingChips.findIndex(
    (chip) => chip.facetId === removal.facetId && chip.value === removal.value
  );
  flushPendingDebounce();
  await nextTick();
  const remaining = appliedFilters(drawerView.filterFacets.value, pendingPanelSelection.value);
  if (remaining.length === 0 || index < 0) return;
  focusNthRemoveButton(drawerPanelEl.value, Math.min(index, remaining.length - 1));
}

/** Spec: "Filtering in the drawer changes nothing on the page until **Show N products** is
 *  pressed." This is the only path out of the pending copy into the applied one — applied, like
 *  every other immediate-apply control, so it flushes the main debounce too rather than leaving a
 *  sidebar change the shopper made before opening the drawer stranded. Flushed before
 *  `publishState()` for the same reason `onSort` is. */
function applyPending(): void {
  selection.value = { ...pendingSelection.value };
  priceMin.value = pendingMin.value;
  priceMax.value = pendingMax.value;
  flushFilterDebounce();
  publishState();
  drawerOpen.value = false;
}

/**
 * **Clear all**, from the drawer's own foot (drawn by the Drawer's footer slot now, not the
 * panel's own hidden copy — see the drawer template below). Reproduces exactly what `FilterPanel`'s
 * internal Clear all does: `clearedSelection()` is `{}`, and `onPendingPanelChange` is the very
 * handler the panel's own `change` event already calls, so the pending copy, the price fields and
 * the pending-count debounce all land exactly where they would have. Focus is left alone, same as
 * the panel's own drawer-mode Clear all (`onClear(false)`): the browser keeps it on the button.
 */
function onDrawerClearAll(): void {
  onPendingPanelChange({});
  flushPendingDebounce();
}

/** Neither debounce outlives the component — a filter ticked right before navigating away must
 *  not fire a request into a storefront read nothing is listening to any more. */
onUnmounted(() => {
  if (filterDebounceTimer !== null) clearTimeout(filterDebounceTimer);
  if (pendingDebounceTimer !== null) clearTimeout(pendingDebounceTimer);
});

// ---------------------------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------------------------

/**
 * The shared product grid (spec "Product grid", 3040): 1 column below 23.25rem (372px) (a card half of a
 * phone that narrow is too small to read, WS-1277), 2 columns up to 48rem with 2rem × 1rem
 * gaps; from 48rem 3 (or 2), gaps 3rem × 1.5rem — the 4-column setting shows 3 here; `columns` from
 * 64rem. Static strings from a lookup, so Tailwind emits every one of them.
 */
const GRID_COLUMNS: Record<string, string> = {
  '2': 'grid-cols-1 @min-[23.25rem]:grid-cols-2',
  '3': 'grid-cols-1 @min-[23.25rem]:grid-cols-2 @tablet:grid-cols-3',
  '4': 'grid-cols-1 @min-[23.25rem]:grid-cols-2 @tablet:grid-cols-3 @content:grid-cols-4',
};
const gridClass: ComputedRef<string> = computed(
  () =>
    `grid gap-x-4 gap-y-8 @tablet:gap-x-6 @tablet:gap-y-12 ${GRID_COLUMNS[columnsChoice.value] ?? GRID_COLUMNS['3']!}`
);

/** A block whose `filters[]` is empty has nothing to put in a sidebar, a drawer or behind the
 *  Filter button — the "empty optional parts render nothing" rule, so the grid simply gets the
 *  whole width. */
const showSidebar = computed(() => hasSidebar.value && filterFacets.value.length > 0);

/**
 * The sticky filter rail, from 64rem. Two things make it usable on a real screen, and both broke
 * once (WS-1277): it was a sticky box as tall as its content, so a rail longer than the viewport
 * could never show its lower groups — a sticky element taller than the viewport only reveals its
 * bottom once the grid beside it has scrolled out — and it sat `--eldra-header-height` below the
 * top even with the header slid away.
 *
 * - **It scrolls itself.** Capped at the viewport less its own top offset and the same 1.5rem at
 *   the bottom (`dvh`, so a phone-sized browser's toolbar is accounted for), with its own
 *   `overflow-y: auto`; `overscroll-contain` keeps a wheel at its end from scrolling the page. The
 *   `-m-1 p-1` pair gives every control's focus ring room inside the scroll box, which would
 *   otherwise clip it at the rail's edges.
 * - **It follows the header.** `--eldra-header-height` is the header's *visible* height —
 *   `navigation` publishes 0 while its bar is slid out of view — so the rail settles 1.5rem from the
 *   viewport's top then and 1.5rem under the bar when it is back; `top` and `max-height`
 *   transition on the same `duration-base` the bar slides with, so the two move together.
 */
const SIDEBAR_CLASS =
  'hidden @content:block @content:sticky @content:-m-1 @content:p-1 ' +
  '@content:top-[calc(1.5rem_+_var(--eldra-header-height,0px))] ' +
  '@content:max-h-[calc(100dvh_-_3rem_-_var(--eldra-header-height,0px))] ' +
  '@content:overflow-y-auto @content:overscroll-contain ' +
  'motion-safe:transition-[top,max-height] motion-safe:duration-base';
const hasFilters = computed(() => filterFacets.value.length > 0);
const hasSort = computed(() => sortOptions.value.length > 0);
const showTopBar = computed(() => hasFilters.value || hasSort.value);

const layoutClass = computed(() =>
  showSidebar.value
    ? '@content:grid @content:grid-cols-[15rem_1fr] @content:items-start @content:gap-12'
    : ''
);
/**
 * The top bar is the below-64rem control row: the Filter button beside the sort select. From 64rem
 * the spec hides it outright ("The mobile top bar is hidden") and the toolbar carries Sort by and
 * Columns instead — which is what the `sidebar` variant does. `drawer-only` has no sidebar, so its
 * Filter button is the only way into the filters and has to survive at every width; its **sort**
 * does not, because the toolbar's own sort select is shown from exactly the same 64rem.
 *
 * So the two halves are hidden separately rather than the whole bar being kept: the bar itself goes
 * from 64rem only in `sidebar` (`topBarClass`), and the sort inside it goes from 64rem in **both**
 * variants (`topBarSortClass`). Exactly one sort control is visible at every width in either
 * variant — the defect this replaced rendered two of them in `drawer-only` at desktop width, one
 * piece of state behind two comboboxes both named "Sort by". Container queries are invisible to
 * jsdom, so these two class strings are what the spec asserts.
 */
const topBarClass = computed(() =>
  [
    'mb-4 grid items-center gap-3',
    hasFilters.value ? 'grid-cols-[auto_1fr]' : 'grid-cols-1',
    hasSidebar.value ? '@content:hidden' : '',
  ].join(' ')
);
/** The top bar's own sort select: never shown from 64rem, where the toolbar's is. */
const TOP_BAR_SORT = '@content:hidden';

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));
const showPaging = computed(() => !showSkeletons.value && cards.value.length > 0);
function hrefForPage(page: number): string {
  const base = categoryScope.value
    ? categoryHref(routeCategoryPath ?? '')
    : catalogueScope.value
      ? CATALOGUE_PATH
      : `/collections/${collectionHandle.value ?? ''}`;
  return safeHref(page > 1 ? `${base}?page=${page}` : base) ?? base;
}
</script>

<template>
  <Section
    v-if="hasCollection || showNoCollectionHint || showNoCategoryHint"
    v-bind="liveListMark"
    spacing="none"
    :aria-label="sectionLabel"
    class="pt-6 pb-[var(--eldra-section-md)]"
  >
    <Container width="wide">
      <EditorPlaceholder
        v-if="showNoCollectionHint"
        :icon="BoxIcon"
        :label="t('grid.noCollectionLabel')"
        :help="t('grid.noCollectionHelp')"
      />

      <EditorPlaceholder
        v-else-if="showNoCategoryHint"
        :icon="BoxIcon"
        :label="t('grid.noCategoryLabel')"
        :help="t('grid.noCategoryHelp')"
      />

      <EditorPlaceholder
        v-else-if="showUnresolvedCollectionHint"
        :icon="BoxIcon"
        :label="t('storefront.unresolvedCollectionLabel')"
        :help="t('storefront.unresolvedCollectionHelp')"
      />

      <template v-else>
        <div :class="layoutClass">
          <aside v-if="showSidebar" :aria-label="t('grid.filters')" :class="SIDEBAR_CLASS">
            <!-- The panel's own head (`show-head`, the default) draws a visible "Filters" `h2`
                 right before its `h3` group triggers, which is what keeps a whole-page axe run's
                 `heading-order` rule happy under the page's own `h1` — no hidden heading to add
                 beside it any more. -->
            <FilterPanel
              ref="sidebarPanelEl"
              dense
              mode="sidebar"
              show-applied
              :facets="filterFacets"
              :model-value="panelSelection"
              :currency="filterCurrency"
              :id-prefix="`collection-grid-sidebar-${uid}`"
              @change="onPanelChange"
              @clear="onPanelClear"
              @remove="onPanelRemove"
            />
          </aside>

          <div class="min-w-0">
            <!-- The filter bar (`filter-bar`): a chip per group, the pressed on/off chips and the
                 sort, one row that wraps on a narrow screen and stays in view while the grid
                 scrolls from 48rem — right under the header while it shows, at the viewport's top
                 while it is slid away (`--eldra-header-height` is the visible height), moving
                 with the bar's own slide. -->
            <template v-if="isBar">
              <div
                v-if="showTopBar"
                role="group"
                :aria-label="t('grid.filterAndSort')"
                class="border-border bg-background @tablet:sticky @tablet:top-[var(--eldra-header-height,0px)] @tablet:z-10 motion-safe:duration-base @content:gap-x-6 flex items-center gap-x-3 border-y py-3.5 motion-safe:transition-[top]"
              >
                <!-- Below 64rem the bar is the Filter button and the sort, and the filters open in
                     the same drawer the other variants use (WS-1987): a row of chips does not fit a
                     phone. From 64rem the chips wrap as one row with the sort at the right. Every
                     chip's popover is teleported, so nothing here clips them. -->
                <Button
                  v-if="hasFilters"
                  data-eldra-filter-bar-drawer-button
                  variant="outline"
                  :icon-left="AdjustmentsIcon"
                  class="@content:hidden min-h-11"
                  aria-haspopup="dialog"
                  :aria-expanded="drawerOpen ? 'true' : 'false'"
                  :aria-controls="drawerId"
                  @click="openDrawer"
                >
                  {{ t('grid.filter') }}
                  <Badge
                    v-if="activeCount > 0"
                    tone="primary"
                    pill
                    class="ms-1"
                    :hidden-suffix="t('grid.nActive', { count: activeCount })"
                  >
                    <span aria-hidden="true">{{ activeCount }}</span>
                  </Badge>
                </Button>
                <div
                  data-eldra-filter-bar-chips
                  class="@max-content:hidden -my-1 flex min-w-0 flex-1 flex-wrap items-center gap-2 py-1"
                >
                  <Popover
                    v-for="facet in barPopoverFacets"
                    :key="facet.id"
                    role="dialog"
                    haspopup="dialog"
                    placement="bottom-start"
                    :aria-label="facet.label"
                    :classes="BAR_POPOVER_CLASSES"
                  >
                    <template #trigger="{ attrs, open }">
                      <button v-bind="attrs" :class="open ? BAR_CHIP_ON : BAR_CHIP_OFF">
                        {{ facet.label }}
                        <Badge
                          v-if="barCount(facet) > 0"
                          tone="primary"
                          pill
                          :hidden-suffix="t('grid.nActive', { count: barCount(facet) })"
                        >
                          <span aria-hidden="true">{{ barCount(facet) }}</span>
                        </Badge>
                        <EldraIcon
                          name="chevron-down"
                          size="sm"
                          :class="
                            open
                              ? 'rotate-180 motion-safe:transition-transform'
                              : 'motion-safe:transition-transform'
                          "
                        />
                      </button>
                    </template>
                    <FilterPanel
                      mode="drawer"
                      dense
                      :show-head="false"
                      :label="facet.label"
                      :facets="popoverFacets(facet)"
                      :model-value="panelSelection"
                      :currency="filterCurrency"
                      :id-prefix="`collection-grid-bar-${uid}-${facet.id}`"
                      :classes="BAR_PANEL_CLASSES"
                      @change="onPanelChange"
                    >
                      <template #foot><span /></template>
                    </FilterPanel>
                  </Popover>

                  <template v-for="facet in barToggleFacets" :key="facet.id">
                    <button
                      v-for="value in facet.values ?? []"
                      :key="value.value"
                      type="button"
                      :aria-pressed="isBarValuePressed(facet.id, value.value) ? 'true' : 'false'"
                      :disabled="value.disabled && !isBarValuePressed(facet.id, value.value)"
                      :class="isBarValuePressed(facet.id, value.value) ? BAR_CHIP_ON : BAR_CHIP_OFF"
                      @click="toggleBarValue(facet.id, value.value)"
                    >
                      {{ value.label }}
                    </button>
                  </template>
                </div>

                <div
                  data-eldra-filter-bar-sort
                  class="@max-content:ms-auto flex shrink-0 items-center gap-x-6"
                >
                  <FieldWrapper
                    v-if="hasSort"
                    :label="t('grid.sort')"
                    class="flex items-center gap-3"
                    :classes="{ label: '@max-content:sr-only mb-0 shrink-0 font-semibold' }"
                  >
                    <!-- Below 64rem a chip like the filters beside it, its label read but not shown
                         (the sort icon says what it is); from 64rem the labelled select. -->
                    <Select
                      :model-value="sort"
                      size="md"
                      :options="sortOptions"
                      :classes="SORT_SELECT_CLASSES"
                      @update:model-value="onSort"
                    >
                      <template #leading><EldraIcon name="arrows-sort" size="sm" /></template>
                    </Select>
                  </FieldWrapper>
                  <FieldWrapper
                    v-if="showColumnSelect"
                    :label="t('grid.columns')"
                    class="@content:flex hidden items-center gap-3"
                    :classes="{ label: 'mb-0 shrink-0 font-semibold' }"
                  >
                    <Select
                      :model-value="columnsChoice"
                      size="md"
                      :options="columnOptions"
                      @update:model-value="onColumns"
                    />
                  </FieldWrapper>
                </div>
              </div>

              <!-- The count and the applied filters as removable tags, then Clear all. The count's
                   number is bold, as the design's "**8** products" (`barCountNumber` — the same
                   words `countText` reads, with the number in a `strong`). -->
              <div class="flex flex-wrap items-center gap-2 pt-4">
                <p
                  ref="countEl"
                  tabindex="-1"
                  role="status"
                  data-eldra-listing-results
                  aria-live="polite"
                  class="text-muted me-2 tabular-nums"
                >
                  <I18nT v-if="barCountNumber !== null" keypath="grid.nProducts" scope="global">
                    <template #count>
                      <strong class="font-bold">{{ barCountNumber }}</strong>
                    </template>
                  </I18nT>
                  <template v-else>{{ countText }}</template>
                </p>
                <ul
                  v-if="barTags.length > 0"
                  ref="barTagsEl"
                  :aria-label="filterPanelMessages.filterPanelApplied"
                  class="flex flex-wrap gap-2"
                >
                  <li v-for="tag in barTags" :key="`${tag.facetId}:${tag.value}`">
                    <!-- The design's `.nw-tag`: a 2rem filled pill, medium weight, a 1rem ×. -->
                    <Chip
                      removable
                      :label="tag.label"
                      :messages="barTagMessages(tag)"
                      class="bg-surface-strong min-h-8 border-transparent font-medium"
                      @remove="removeBarTag(tag)"
                    />
                  </li>
                </ul>
                <Button v-if="activeCount > 0" variant="link" size="sm" @click="onClearAll">
                  {{ filterPanelMessages.filterPanelClearAll }}
                </Button>
              </div>
            </template>

            <!-- Top bar: Filter + sort, below 64rem (always in drawer-only). -->
            <div v-if="showTopBar && !isBar" :class="topBarClass">
              <Button
                v-if="hasFilters"
                variant="outline"
                :icon-left="AdjustmentsIcon"
                class="min-h-11"
                aria-haspopup="dialog"
                :aria-expanded="drawerOpen ? 'true' : 'false'"
                :aria-controls="drawerId"
                @click="openDrawer"
              >
                {{ t('grid.filter') }}
                <Badge
                  v-if="activeCount > 0"
                  tone="primary"
                  pill
                  class="ms-1"
                  :hidden-suffix="t('grid.nActive', { count: activeCount })"
                >
                  <span aria-hidden="true">{{ activeCount }}</span>
                </Badge>
              </Button>
              <FieldWrapper
                v-if="hasSort"
                :label="t('grid.sortBy')"
                :class="TOP_BAR_SORT"
                :classes="{ label: 'sr-only' }"
              >
                <Select
                  :model-value="sort"
                  size="md"
                  :options="sortOptions"
                  :leading-icon="SortIcon"
                  :classes="{ value: 'font-semibold' }"
                  @update:model-value="onSort"
                />
              </FieldWrapper>
            </div>

            <!-- Toolbar: the count, and Sort by + Columns from 64rem. -->
            <div
              v-if="!isBar"
              class="border-border flex flex-wrap items-center gap-x-6 gap-y-2 border-b pb-4"
            >
              <p
                ref="countEl"
                tabindex="-1"
                role="status"
                aria-live="polite"
                data-eldra-listing-results
                class="text-body-sm text-muted tabular-nums"
              >
                {{ countText }}
              </p>
              <div class="@content:flex ms-auto hidden items-center gap-6">
                <FieldWrapper
                  v-if="hasSort"
                  :label="t('grid.sortBy')"
                  class="flex items-center gap-2"
                  :classes="{ label: 'text-body-sm text-muted mb-0 shrink-0 font-medium' }"
                >
                  <Select
                    :model-value="sort"
                    size="sm"
                    :options="sortOptions"
                    @update:model-value="onSort"
                  />
                </FieldWrapper>
                <FieldWrapper
                  v-if="showColumnSelect"
                  :label="t('grid.columns')"
                  class="flex items-center gap-2"
                  :classes="{ label: 'text-body-sm text-muted mb-0 shrink-0 font-medium' }"
                >
                  <Select
                    :model-value="columnsChoice"
                    size="sm"
                    :options="columnOptions"
                    @update:model-value="onColumns"
                  />
                </FieldWrapper>
              </div>
            </div>

            <!-- Results: 2rem under the filter bar's count row (the design's own gap), 1.5rem
                 under the sidebar layout's toolbar rule. -->
            <div :class="['relative', isBar ? 'mt-8' : 'mt-6']">
              <VisuallyHidden as="h2" :id="productsHeadingId">{{
                t('grid.products')
              }}</VisuallyHidden>

              <!-- One region for the whole grid, always mounted and empty until there is
                   something to say: a live region inserted with its message already in it is
                   announced unreliably, and the cards deliberately do not announce for themselves
                   (`:announce="false"` below). -->
              <VisuallyHidden as="p" role="status">{{ announcement }}</VisuallyHidden>

              <!-- The arrival skeleton (WS-2020): in the prerendered HTML only, and drawn by the
                   theme's CSS (`app/assets/main.css`) over the results below only while the page
                   is marked as arriving with a listing query. Gone once mounted, when
                   `showSkeletons` above takes over. -->
              <ul
                v-if="!hydrated && !showSkeletons && cards.length > 0"
                role="list"
                aria-hidden="true"
                data-eldra-listing-arrival
                :class="gridClass"
              >
                <!-- One per card it covers, not `skeletonCount`: that is kept by a watcher a
                     server render runs before its data is in, so the server would draw a full
                     page of them and the browser only the cards it has. -->
                <li v-for="index in cards.length" :key="index" class="flex flex-col gap-3">
                  <Skeleton variant="media" ratio="4x5" />
                  <Skeleton variant="text" :lines="2" />
                </li>
              </ul>

              <ul
                v-if="showSkeletons"
                role="list"
                :aria-labelledby="productsHeadingId"
                :class="gridClass"
                aria-hidden="true"
              >
                <li v-for="index in skeletonCount" :key="index" class="flex flex-col gap-3">
                  <Skeleton variant="media" ratio="4x5" />
                  <Skeleton variant="text" :lines="2" />
                </li>
              </ul>

              <ul
                v-else-if="cards.length > 0"
                role="list"
                data-eldra-listing-results
                :aria-labelledby="productsHeadingId"
                :aria-busy="updating ? 'true' : undefined"
                :class="[GRID_LAYER_CLASS, gridClass, updating ? UPDATING_PULSE : '']"
                :inert="updating || undefined"
              >
                <li v-for="entry in cards" :key="entry.item.handle">
                  <ProductCard
                    v-bind="productCardLook(t, entry.product.title)"
                    :currencies="cardCurrencies.currencies"
                    :shopper-currency="cardCurrencies.shopperCurrency"
                    :product="entry.product"
                    :currency="entry.currency"
                    ratio="4x5"
                    :heading-level="3"
                    :class="CARD_CLASS"
                    @quick-add="quickAdd.add(entry.item)"
                    :revalidating="entry.revalidating"
                    :announce="false"
                    :link-as="entry.internal ? EldraRouterLink : undefined"
                  />
                </li>
              </ul>

              <EmptyState
                v-else
                variant="noResults"
                :icon="AdjustmentsIcon"
                :title="emptyTitle"
                :text="emptyText"
                :heading-level="3"
              >
                <template #actions>
                  <Button variant="primary" @click="onClearAll">
                    {{ t('grid.clearFilters') }}
                  </Button>
                </template>
              </EmptyState>
            </div>

            <!-- Paging. -->
            <div v-if="showPaging" data-eldra-listing-results class="mt-14">
              <LoadMore
                v-if="isLoadMore"
                :shown="cards.length"
                :total="total"
                :noun="t('grid.productsNoun')"
                :pending="loadingMore"
                :classes="LOAD_MORE_CLASSES"
                class="gap-3.5"
                @load="onLoadMore"
              />
              <Pagination
                v-else
                :page="currentPage"
                :total-pages="totalPages"
                :href-for-page="hrefForPage"
                :link-as="EldraRouterLink"
                :aria-label="t('grid.pagination')"
              />
            </div>
          </div>
        </div>

        <!-- Every variant's drawer: `filter-bar` opens it below 64rem (WS-1987). -->
        <Drawer
          v-if="hasFilters"
          :id="drawerId"
          v-model="drawerOpen"
          side="right"
          :title="t('grid.filter')"
          width="min(24rem, 100%)"
          :classes="{ footer: 'grid grid-cols-[auto_1fr]' }"
        >
          <!-- `show-head false`: the Drawer's own title above is already this panel's heading, so
               it draws no second one of its own. The panel's own foot is hidden
               (`classes.foot: 'hidden'`): at 360 it used to sit `static` at the end of the
               scrolling groups, bottom off-screen in a short viewport, so a shopper had to scroll
               the whole filter list to find Clear all / Show N products. The Drawer's own `footer`
               slot below draws the foot instead — a true sibling of the scrolling `body`, outside
               its `overflow-y-auto`, so it stays pinned at the bottom of the dialog while the
               groups scroll under it (spec "Filter panel" → Anatomy item 14: "Drawer foot (drawer
               mode, supplied by the Drawer)"). `classes.footer` turns the Drawer's own flex foot
               into the spec's 2-column grid (`auto | 1fr`); its `border-t`/`bg-background` are the
               Drawer's own foot chrome already, which is exactly the top rule and background fill
               the spec asks for. -->
          <!-- Named after the drawer: the sidebar's panel is in the page too, and two forms both named
               "Product filters" are one landmark twice (axe 4.14 `landmark-unique`). -->
          <FilterPanel
            ref="drawerPanelEl"
            mode="drawer"
            :label="t('grid.filter')"
            :show-head="false"
            show-applied
            :facets="drawerView.filterFacets.value"
            :model-value="pendingPanelSelection"
            :currency="filterCurrency"
            :result-count="pendingTotal"
            :id-prefix="`collection-grid-drawer-${uid}`"
            :classes="{ foot: 'hidden' }"
            @change="onPendingPanelChange"
            @clear="flushPendingDebounce"
            @apply="applyPending"
            @remove="onPendingPanelRemove"
          />

          <template #footer>
            <Button variant="outline" type="button" @click="onDrawerClearAll">
              {{ filterPanelMessages.filterPanelClearAll }}
            </Button>
            <Button variant="primary" type="button" block @click="applyPending">
              {{
                pendingTotal === null
                  ? filterPanelMessages.filterPanelShowProducts
                  : filterPanelMessages.filterPanelShowResults(pendingTotal)
              }}
            </Button>
          </template>
        </Drawer>
      </template>
    </Container>
  </Section>
</template>
