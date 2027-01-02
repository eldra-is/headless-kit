<script setup lang="ts">
/** The products of a category, a collection or the whole shop from edge to edge, with the filters and the
 *  order in one drawer. */
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import {
  Button,
  Drawer,
  EditorPlaceholder,
  FilterPanel,
  LoadMore,
  Pagination,
  RadioGroup,
  Link,
  Section,
  Skeleton,
  VisuallyHidden,
  type FilterFacet,
  type FilterSelection as UiFilterSelection,
  type SelectOption,
} from '@eldrajs/ui';
import { liveListAttributes } from '@eldrajs/sdk/live';
import { useEldraListingArrival } from '@eldrajs/theme-vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { iconComponent } from '../../app/composables/iconComponent';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useProductCount } from '../../app/composables/useProductCount';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useI18n } from 'vue-i18n';
import { useUiId } from '../../app/composables/useUiId';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ProductGrid from '../../app/components/ProductGrid.vue';
import NothingHere from '../../app/components/NothingHere.vue';
import { useMoney } from '../../app/storefront/money';
import {
  collectionSelector,
  selectorNeedsPublish,
  selectorSlug,
} from '../../app/storefront/collectionSelector';
import type { CatalogFacets, StorefrontCollectionSelector } from '../../app/storefront/types';
import { canonicalAvailabilityValues } from '../../app/storefront/facets';
import { CATALOGUE_PATH } from '../../app/storefront/categories';
import { authorText } from '../../app/utils/authorText';
import { categoryHref, safeHref } from '../../app/utils/links';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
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
import { longWord } from '../../app/utils/longWord';
const BoxIcon = iconComponent('box');
/** Values this short are sizes: they stand as squares in a row and not as a list. */
const SHORT = 4;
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
const countOf = useProductCount();
const route = storefront.route;
const uid = useUiId();
const drawerId = `collection-grid-drawer-${uid}`;
const pageSize = computed(() =>
  Number(normaliseChoice(data.value.pageSize, ['12', '24', '48'], '24'))
);

const isLoadMore = computed(
  () =>
    normaliseChoice(data.value.paginationStyle, ['load-more', 'pages'], 'load-more') === 'load-more'
);

function normaliseChoice(value: unknown, allowed: string[], fallback: string): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  return allowed.includes(raw) ? raw : fallback;
}

const catalogueScope = computed(() => data.value.scope === 'catalogue');
const categoryScope = computed(() => data.value.scope === 'category');
const routeCategoryPath = route.categoryPath;
const routeCategorySlug = route.categorySlug;
const categoryScopeSlug = computed(() => (categoryScope.value ? routeCategorySlug : null));
const storeWideScope = computed(() => catalogueScope.value || categoryScope.value);
const categoryScopeOption = computed<{ categoryPath?: string }>(() =>
  categoryScope.value && routeCategoryPath !== null ? { categoryPath: routeCategoryPath } : {}
);

const selected = computed<StorefrontCollectionSelector | null>(() =>
  collectionSelector(data.value.collection, route.collectionHandle)
);

const collectionHandle = computed<string | null>(() => selectorSlug(selected.value));
const hasCollection = computed(() => {
  if (categoryScope.value) return routeCategoryPath !== null;
  return catalogueScope.value || selected.value !== null;
});

const showNoCollectionHint = computed(
  () => editing.value && !storeWideScope.value && !hasCollection.value
);

const showNoCategoryHint = computed(
  () => editing.value && categoryScope.value && !hasCollection.value
);

const collectionInfoHandle = computed(() => (storeWideScope.value ? null : collectionHandle.value));
const collection = storefront.catalog.collection(collectionInfoHandle);
const collectionTitle = computed(
  () => collection.data.value?.title ?? collectionHandle.value ?? ''
);

const sectionLabel = computed(() =>
  storeWideScope.value || collectionTitle.value === ''
    ? t('grid.products')
    : t('grid.sectionLabel', { collection: collectionTitle.value })
);

const filterFields = computed(() =>
  ((data.value.filters ?? []) as FilterField[]).filter(
    (row): row is FilterField & { source: FilterFieldSource } => {
      if (!isFilterFieldSource(row.source)) return false;
      const key = optionKeyOf(row.source);
      return key === null || usableOptionKey(key) !== null;
    }
  )
);

const wantsEveryOption = computed(() => filterFields.value.some((row) => row.source === 'options'));
function explicitOptionKeys(): string[] {
  const keys: string[] = [];
  for (const row of filterFields.value) {
    const key = optionKeyOf(row.source);
    if (key !== null && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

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

function managedSources(
  optionKeys: readonly string[],
  toggleKeys: readonly string[]
): FilterSource[] {
  const out: FilterSource[] = FIXED_FILTER_SOURCES.filter((source) => source !== 'price');
  for (const key of optionKeys) out.push(optionSourceFor(key));
  for (const key of toggleKeys) out.push(toggleSourceFor(key));
  return out;
}

function filterSelectionFromRoute(
  optionKeys: readonly string[],
  toggleKeys: readonly string[]
): FilterSelection {
  const out: FilterSelection = {};
  for (const source of managedSources(optionKeys, toggleKeys)) {
    const values = route.filters[queryKeyFor(source)];
    if (values === undefined || values.length === 0) continue;
    const next =
      source === 'availability'
        ? canonicalAvailabilityValues(values)
        : toggleKeyOf(source) !== null
          ? ['1']
          : [...values];
    if (next.length > 0) out[source] = next;
  }
  return out;
}

function initialFilterSelection(): FilterSelection {
  return filterSelectionFromRoute(explicitOptionKeys(), []);
}

function routePriceRange(): PriceRange {
  return parsePriceRange(route.filters.price?.[0]);
}

const selection = ref<FilterSelection>(initialFilterSelection());
const initialPrice = routePriceRange();
const priceMin = ref(initialPrice.min);
const priceMax = ref(initialPrice.max);
const configuredSortOptions = computed<SelectOption[]>(() => {
  const SORT_LABEL: Record<string, string> = {
    featured: t('grid.sortFeatured'),
    'price-asc': t('grid.sortPriceAsc'),
    'price-desc': t('grid.sortPriceDesc'),
    newest: t('grid.sortNewest'),
    name: t('grid.sortName'),
  };
  const rows = (data.value.sortOptions ?? []) as SortOptionField[];
  return rows
    .filter((row): row is SortOptionField & { option: string } => {
      return typeof row.option === 'string' && row.option in SORT_LABEL;
    })
    .map((row) => ({
      value: row.option,
      label: (row.label ?? '').trim() || SORT_LABEL[row.option]!,
    }));
});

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

const pagesLoaded = ref(1);
const currentPage = computed(() => {
  const page = Math.trunc(route.page);
  return Number.isFinite(page) && page > 0 ? page : 1;
});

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

const FILTER_DEBOUNCE_MS = 350;
const liveRequestOptions = computed(() => ({
  page: isLoadMore.value ? 1 : currentPage.value,
  pageSize: isLoadMore.value ? pageSize.value * pagesLoaded.value : pageSize.value,
  sort: sort.value === '' ? undefined : sort.value,
  filters: requestFilters.value,
  ...categoryScopeOption.value,
}));

const debounceArmed = ref(false);
let filterDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const requestOptions = shallowRef(liveRequestOptions.value);
watch(liveRequestOptions, (value) => {
  if (!debounceArmed.value) requestOptions.value = value;
});

function armFilterDebounce(): void {
  debounceArmed.value = true;
  if (filterDebounceTimer !== null) clearTimeout(filterDebounceTimer);
  filterDebounceTimer = setTimeout(() => {
    filterDebounceTimer = null;
    debounceArmed.value = false;
    requestOptions.value = liveRequestOptions.value;
  }, FILTER_DEBOUNCE_MS);
}

function flushFilterDebounce(): void {
  if (filterDebounceTimer !== null) {
    clearTimeout(filterDebounceTimer);
    filterDebounceTimer = null;
  }
  debounceArmed.value = false;
  requestOptions.value = liveRequestOptions.value;
}

const products = storeWideScope.value
  ? storefront.catalog.products(requestOptions)
  : storefront.catalog.collectionProducts(selected, requestOptions);
const items = computed(() => products.data.value?.items ?? []);
const liveListMark = computed(() => liveListAttributes(products.data.value?.liveList));
const money = useMoney();
const shopperCurrency = storefront.currency.active;
const filterCurrency = computed(() => shopperCurrency.value ?? money.currency.value);
const total = computed(() => products.data.value?.total ?? 0);
const facets = computed(() => products.data.value?.facets);
const unfilterableSources = computed(() => new Set(products.data.value?.unfilterable ?? []));
const sortOptions = computed<SelectOption[]>(() => {
  const unsortable = products.data.value?.unsortable;
  if (unsortable === undefined) return configuredSortOptions.value;
  return configuredSortOptions.value.filter((option) => !unsortable.includes(option.value));
});

watch(
  sortOptions,
  (options) => {
    if (options.some((option) => option.value === sort.value)) return;
    sort.value = options.length > 0 ? options[0]!.value : '';
  },
  { immediate: true }
);

const pending = products.pending;
const showUnresolvedCollectionHint = computed(
  () =>
    editing.value &&
    selectorNeedsPublish(selected.value) &&
    !pending.value &&
    products.data.value === null
);

const loading = products.loading;
const arrival = useEldraListingArrival();
const ARRIVAL_BACKSTOP_MS = 10_000;
const hydrated = ref(false);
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
const { any: cardsRevalidating, refreshing } = useRevalidating({
  keys: () => products.revalidating.value,
  refreshing: () =>
    (loading.value && hasData.value && !loadingMore.value) || storefront.currency.pending.value,
});

const updating = computed(() => debounceArmed.value || refreshing.value);
const UPDATING_PULSE =
  'animate-eldra-pulse-soft motion-reduce:animate-none motion-reduce:opacity-80';
const showCardRefresh = computed(() => !updating.value && cardsRevalidating.value);
const announcement = computed(() => (showCardRefresh.value ? t('storefront.updatingValues') : ''));
const cards = useProductTiles(
  () => items.value,
  () => showCardRefresh.value
);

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

function defaultFacetLabel(source: FilterSource, names: ReadonlyMap<string, string>): string {
  if (source === 'price') return t('grid.price');
  if (source === 'category') return t('grid.legendCategory');
  if (source === 'collection') return t('grid.legendCollection');
  if (source === 'availability') return t('grid.legendAvailability');
  if (source === 'brand') return t('grid.legendBrand');
  const key = optionKeyOf(source);
  return names.get(key ?? '') ?? key ?? source;
}

const availabilityLabels = computed(() => ({
  inStock: t('grid.availabilityInStock'),
  outOfStock: t('grid.availabilityOutOfStock'),
  onSale: t('grid.onOffer'),
}));

const facetPriceSpan = computed<PriceSpan | null>(() => facets.value?.price ?? null);
const loadedPriceSpan = ref<PriceSpan | null>(null);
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
function look(facet: FilterFacet): FilterFacet {
  if (facet.type === 'toggle') return { ...facet, type: 'list' };
  const isShort =
    facet.type === 'list' &&
    isOption(facet.id) &&
    (facet.values ?? []).every(({ label }) => label.length <= SHORT);
  return isShort ? { ...facet, type: 'size' } : facet;
}
const isOption = (id: string): boolean => !(FIXED_FILTER_SOURCES as readonly string[]).includes(id);
function facetViewFor(
  facetsOf: () => CatalogFacets | undefined,
  selectionOf: () => FilterSelection,
  rangeOf: () => PriceRange
) {
  const optionNames = computed(
    () => new Map((facetsOf()?.options ?? []).map((option) => [option.key, option.name] as const))
  );
  const priceSpan = computed<PriceSpan>(() =>
    spanWithRange(facetsOf()?.price ?? loadedPriceSpan.value ?? EMPTY_SPAN, rangeOf())
  );
  const priceStep = computed(() => {
    const own = data.value.priceStep;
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
      colourLayout: 'list',
      sizeGuideHref: undefined,
      price: {
        min: priceSpan.value.min,
        max: priceSpan.value.max,
        step: priceStep.value,
        slider: false,
        currency: money.currency.value !== undefined,
      },
    }).map(look)
  );
  const sourceMap = computed(() => facetSourceMap(expandedFilterRows.value));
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

const panelSelection = computed<UiFilterSelection>(() =>
  panelSelectionFor(selection.value, { min: priceMin.value, max: priceMax.value }, priceSpan.value)
);

const pendingPanelSelection = computed<UiFilterSelection>(() =>
  panelSelectionFor(
    pendingSelection.value,
    { min: pendingMin.value, max: pendingMax.value },
    drawerView.priceSpan.value
  )
);

/** How many choices are on, for the button that opens the drawer. */
const filterCount = computed(
  () =>
    Object.values(selection.value).reduce((sum, values) => sum + (values?.length ?? 0), 0) +
    (priceMin.value !== '' || priceMax.value !== '' ? 1 : 0)
);

const isFiltered = computed(() => filterCount.value > 0);
const emptyText = computed(() =>
  isFiltered.value ? t('grid.noMatch') : authorText(data.value.emptyText) || t('grid.empty')
);

function adoptRouteState(): void {
  let changed = false;
  const next = filterSelectionFromRoute(readableOptionKeys(selection.value), [
    ...toggleKeySet.value,
  ]);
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
  if (changed) flushFilterDebounce();
}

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
  watch(() => [route.filters, route.sort, facets.value], adoptRouteState, {
    deep: true,
  });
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
    price: formatPriceRange({ min: priceMin.value, max: priceMax.value }),
  };
  const sources = new Set<FilterSource>();
  const add = (source: FilterSource): void => {
    const key = optionKeyOf(source);
    if (key !== null && usableOptionKey(key) === null) return;
    sources.add(source);
  };
  for (const source of managedSources(readableOptionKeys(selection.value), [
    ...toggleKeySet.value,
  ])) {
    add(source);
  }
  for (const option of facets.value?.options ?? []) add(optionSourceFor(option.key));
  for (const toggle of facets.value?.toggles ?? []) add(toggleSourceFor(toggle.key));
  for (const source of Object.keys(selection.value)) {
    if (isFilterSource(source)) add(source);
  }
  for (const source of sources) {
    if (queryKeyFor(source) === 'price') continue;
    patch[queryKeyFor(source)] = selection.value[source] ?? null;
  }
  route.setQuery(patch);
}

const LOAD_MORE_CLASSES = { status: 'text-body', button: 'px-7' };
const countText = computed(() =>
  showSkeletons.value || updating.value ? t('grid.updating') : countOf(total.value)
);

const countEl = ref<HTMLElement | null>(null);
function focusCount(): void {
  countEl.value?.focus();
}

async function onClearAll(): Promise<void> {
  selection.value = {};
  priceMin.value = '';
  priceMax.value = '';
  flushFilterDebounce();
  publishState();
  await nextTick();
  focusCount();
}

function onLoadMore(): void {
  loadingMore.value = true;
  pagesLoaded.value += 1;
  flushFilterDebounce();
}

const drawerOpen = ref(false);
const drawerUsed = ref(false);
const pendingSelection = ref<FilterSelection>({});
const pendingMin = ref('');
const pendingMax = ref('');
const pendingSort = ref('');
const pendingSelected = computed(() => (drawerUsed.value ? selected.value : null));
const pendingFilters = computed(() =>
  requestFiltersFor(pendingSelection.value, pendingMin.value, pendingMax.value)
);

const debouncedPendingFilters = ref(pendingFilters.value);
let pendingDebounceTimer: ReturnType<typeof setTimeout> | null = null;
function armPendingDebounce(): void {
  if (pendingDebounceTimer !== null) clearTimeout(pendingDebounceTimer);
  pendingDebounceTimer = setTimeout(() => {
    pendingDebounceTimer = null;
    debouncedPendingFilters.value = pendingFilters.value;
  }, FILTER_DEBOUNCE_MS);
}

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

const pendingCatalogueOptions = computed(() => (drawerUsed.value ? pendingOptions.value : null));
const pendingProducts = storeWideScope.value
  ? storefront.catalog.products(pendingCatalogueOptions)
  : storefront.catalog.collectionProducts(pendingSelected, pendingOptions);
const pendingTotal = computed(() => pendingProducts.data.value?.total ?? total.value);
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
  pendingSort.value = sort.value;
  drawerUsed.value = true;
  drawerOpen.value = true;
  flushPendingDebounce();
  if (JSON.stringify(debouncedPendingFilters.value) !== before)
    settledPendingFacets.value = undefined;
}

function onPendingPanelChange(next: UiFilterSelection): void {
  const applied = applyPanelSelection(next, {
    sources: drawerView.sourceMap.value,
    toggleKeys: drawerView.toggleKeySet.value,
    priceSpan: drawerView.priceSpan.value,
    appliedPrice: { min: pendingMin.value, max: pendingMax.value },
  });
  pendingSelection.value = applied.selection;
  pendingMin.value = applied.price.min;
  pendingMax.value = applied.price.max;
  armPendingDebounce();
}

function applyPending(): void {
  selection.value = { ...pendingSelection.value };
  priceMin.value = pendingMin.value;
  priceMax.value = pendingMax.value;
  sort.value = pendingSort.value;
  flushFilterDebounce();
  publishState();
  drawerOpen.value = false;
}

function onDrawerClearAll(): void {
  pendingSelection.value = {};
  pendingMin.value = '';
  pendingMax.value = '';
  flushPendingDebounce();
}

onUnmounted(() => {
  if (filterDebounceTimer !== null) clearTimeout(filterDebounceTimer);
  if (pendingDebounceTimer !== null) clearTimeout(pendingDebounceTimer);
});

const hasFilters = computed(
  () =>
    filterFacets.value.length > 0 &&
    (cards.value.length > 0 || isFiltered.value || showSkeletons.value)
);
const hasSort = computed(() => sortOptions.value.length > 1);
const PANEL_CLASSES = {
  group: 'border-0',
  trigger: 'px-0 min-h-11 pointer-events-none',
  groupLabel: 'text-body font-medium tracking-normal',
  badge: 'hidden',
  summary: 'hidden',
  chevron: 'hidden',
  body: 'px-0 pt-1 pb-7',
  values: 'has-[[data-part=swatch]]:grid-cols-2 has-[[data-part=swatch]]:gap-y-0',
  row: 'mx-0 px-0 min-h-11 gap-x-3',
  count: 'hidden',
  swatch: 'size-6 border-text/35',
  tile: 'min-h-12 min-w-15 rounded-none border-0 bg-surface has-checked:bg-primary has-checked:text-primary-contrast',
  separator: 'hidden',
  fields: 'grid grid-cols-2 gap-3 [&_[data-part=control]]:h-13',
  foot: 'hidden',
};
const drawerFacetsShown = computed(() =>
  drawerView.filterFacets.value.map((facet) => ({ ...facet, collapsed: false }))
);

/** A group of fields has no type of its own in the theme's block types. */
interface Tile {
  link?: EldraLink;
  label?: string;
  picture?: EldraMedia;
}
const { themeLink } = useThemeLinks();
const tile = computed(() => {
  const { link: to, label, picture } = (data.value.tile ?? {}) as Tile;
  const link = themeLink(to, label);
  return link === null || link.label === '' ? null : { link, picture };
});
/** Side by side in one size is what lets a shopper compare, so a chosen order or filter makes all single. */
const isComposed = computed(
  () =>
    !isFiltered.value &&
    (sort.value === '' || sort.value === (sortOptions.value[0]?.value ?? sort.value))
);
const isComplete = computed(() => cards.value.length >= total.value);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));
const showPaging = computed(
  () => !showSkeletons.value && cards.value.length > 0 && total.value > pageSize.value
);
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
    class="pb-[var(--part)]"
  >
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
      <div v-if="cards.length > 0 || isFiltered || showSkeletons" class="list-bar">
        <p
          ref="countEl"
          tabindex="-1"
          role="status"
          aria-live="polite"
          data-eldra-listing-results
          class="text-muted max-mid:mr-auto outline-none"
        >
          {{ countText }}
        </p>
        <Button
          v-if="hasFilters || hasSort"
          type="button"
          variant="ghost"
          aria-haspopup="dialog"
          :aria-expanded="drawerOpen ? 'true' : 'false'"
          :aria-controls="drawerId"
          class="underline-hover h-auto min-h-11 border-0 px-0 hover:bg-transparent"
          @click="openDrawer"
        >
          {{ isFiltered ? t('grid.filterCount', { count: filterCount }) : t('grid.filter') }}
        </Button>
      </div>
      <VisuallyHidden as="h2">{{ t('grid.products') }}</VisuallyHidden>
      <VisuallyHidden as="p" role="status">{{ announcement }}</VisuallyHidden>
      <div
        v-if="!hydrated && !showSkeletons && cards.length > 0"
        aria-hidden="true"
        data-eldra-listing-arrival
        class="@container mx-[var(--edge)]"
      >
        <div class="product-grid">
          <Skeleton
            v-for="index in cards.length"
            :key="index"
            variant="media"
            class="aspect-auto h-[var(--photo)] rounded-none"
          />
        </div>
      </div>
      <div v-if="showSkeletons" class="@container mx-[var(--edge)]" aria-hidden="true">
        <div class="product-grid">
          <Skeleton
            v-for="index in skeletonCount"
            :key="index"
            variant="media"
            class="aspect-auto h-[var(--photo)] rounded-none"
          />
        </div>
      </div>
      <ProductGrid
        v-else-if="cards.length > 0"
        data-eldra-listing-results
        :entries="cards"
        :label="sectionLabel"
        :heading-level="3"
        :wide="data.widePictures !== false && isComposed"
        :complete="isComplete"
        :aria-busy="updating ? 'true' : undefined"
        :class="['isolate', updating ? UPDATING_PULSE : '']"
        :inert="updating || undefined"
      >
        <template v-if="tile && isComposed && isComplete" #tile>
          <Link
            :href="tile.link.href"
            :as="tile.link.as"
            :underline="false"
            class="photo-link grows group relative block h-[var(--photo)] overflow-hidden no-underline"
            :classes="{
              label: tile.picture?.url
                ? 'photo-with-word block h-full tint-42'
                : 'photo-with-word block h-full',
            }"
          >
            <UiImageSlot
              :picture="tile.picture"
              tone="wine"
              word-class="top-0 bottom-24"
              sizes="(min-width: 1001px) 50vw, 100vw"
            />
            <span
              class="photo-word word-room text-panel text-primary-contrast group-hover:underlined absolute right-5 bottom-5 left-5 z-[1] group-hover:decoration-2 group-hover:underline-offset-[0.15em]"
              :style="longWord(tile.link.label)"
              ><span>{{ tile.link.label }}</span></span
            >
          </Link>
        </template>
      </ProductGrid>
      <div v-else class="px-[var(--gut)] py-16">
        <NothingHere :text="emptyText">
          <Button
            v-if="isFiltered"
            type="button"
            variant="primary"
            class="px-7"
            @click="onClearAll"
            >{{ t('grid.clearFilters') }}</Button
          >
          <Button
            v-else-if="!catalogueScope"
            variant="primary"
            class="px-7"
            :href="CATALOGUE_PATH"
            :as="EldraRouterLink"
            >{{ t('grid.seeAll') }}</Button
          >
        </NothingHere>
      </div>
      <div v-if="showPaging" data-eldra-listing-results class="mt-14 px-[var(--gut)]">
        <LoadMore
          v-if="isLoadMore"
          :shown="cards.length"
          :total="total"
          :noun="t('grid.productsNoun')"
          :pending="loadingMore"
          :classes="LOAD_MORE_CLASSES"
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
    </template>
    <Drawer
      v-if="hasFilters || hasSort"
      :id="drawerId"
      v-model="drawerOpen"
      side="right"
      :title="t('grid.filter')"
      :classes="{ footer: 'grid justify-items-center gap-1 border-t-0' }"
    >
      <RadioGroup
        v-if="hasSort"
        v-model="pendingSort"
        :name="`sort-${uid}`"
        :legend="t('grid.sortBy')"
        :options="sortOptions"
        class="mb-7"
        :classes="{
          legend: 'text-body font-medium',
          options: 'gap-0',
          option: 'min-h-11 items-center py-0',
        }"
      />
      <FilterPanel
        v-if="hasFilters"
        mode="drawer"
        dense
        :label="t('grid.filters')"
        :show-head="false"
        :facets="drawerFacetsShown"
        :model-value="pendingPanelSelection"
        :currency="filterCurrency"
        :id-prefix="`collection-grid-drawer-${uid}`"
        :classes="PANEL_CLASSES"
        @change="onPendingPanelChange"
      />
      <template #footer>
        <Button
          variant="primary"
          size="lg"
          type="button"
          block
          class="underline-hover"
          @click="applyPending"
        >
          {{ t('grid.show', { products: countOf(pendingTotal) }) }}
        </Button>
        <Button type="button" variant="ghost" class="underline-hover" @click="onDrawerClearAll">{{
          t('grid.clearAll')
        }}</Button>
      </template>
    </Drawer>
  </Section>
</template>
