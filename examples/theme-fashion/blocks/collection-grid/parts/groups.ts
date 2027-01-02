import { IN_STOCK, OUT_OF_STOCK } from '../../../app/storefront/facets';
import type { CatalogFacetTerm, CatalogFacets } from '../../../app/storefront/types';
import type {
  FilterFacet,
  FilterFacetLayout,
  FilterFacetType,
  FilterFacetValue,
  FilterSelection as UiFilterSelection,
} from '@eldrajs/ui';

export type OptionFilterSource = `option:${string}`;

export type ToggleFilterSource = `toggle:${string}`;

export type FilterSource =
  | 'category'
  | 'collection'
  | 'price'
  | 'availability'
  | 'brand'
  | OptionFilterSource
  | ToggleFilterSource;

export type FilterFieldSource = FilterSource | 'options';

export const OPTION_SOURCE = 'option:';
export const TOGGLE_SOURCE = 'toggle:';

export function optionKeyOf(source: string): string | null {
  if (!source.startsWith(OPTION_SOURCE)) return null;
  const key = source.slice(OPTION_SOURCE.length);
  return key === '' ? null : key;
}

export function toggleKeyOf(source: string): string | null {
  if (!source.startsWith(TOGGLE_SOURCE)) return null;
  const key = source.slice(TOGGLE_SOURCE.length);
  return key === '' ? null : key;
}

export function optionSourceFor(key: string): OptionFilterSource {
  return `${OPTION_SOURCE}${key}`;
}

export function toggleSourceFor(key: string): ToggleFilterSource {
  return `${TOGGLE_SOURCE}${key}`;
}

export function toggleQueryKey(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());
}

export const FIXED_FILTER_SOURCES = [
  'category',
  'collection',
  'price',
  'availability',
  'brand',
] as const satisfies readonly FilterSource[];

const RESERVED_QUERY_KEYS: ReadonlySet<string> = new Set<string>([
  ...FIXED_FILTER_SOURCES,
  'q',
  'page',
  'token',
  'sort',
  'columns',
]);

const warnedKeys = new Set<string>();

export function usableOptionKey(key: string | null): string | null {
  if (key === null) return null;
  if (!RESERVED_QUERY_KEYS.has(key)) return key;
  const meta = import.meta as ImportMeta & { env?: { DEV?: boolean } };
  if (meta.env?.DEV === true && !warnedKeys.has(key)) {
    warnedKeys.add(key);
    console.warn(
      `[eldra] collection-grid: the variant option "${key}" cannot be filtered on, because ` +
        `?${key}= already belongs to another filter or to the page's own route state. ` +
        'Its facet is not shown. Rename the option key in the store to offer it.'
    );
  }
  return null;
}

export function isFilterSource(value: unknown): value is FilterSource {
  if (typeof value !== 'string') return false;
  if ((FIXED_FILTER_SOURCES as readonly string[]).includes(value)) return true;
  return optionKeyOf(value) !== null || toggleKeyOf(value) !== null;
}

export function isFilterFieldSource(value: unknown): value is FilterFieldSource {
  return value === 'options' || isFilterSource(value);
}

export function queryKeyFor(source: FilterSource): string {
  const toggleKey = toggleKeyOf(source);
  if (toggleKey !== null) return toggleQueryKey(toggleKey);
  return optionKeyOf(source) ?? source;
}

export interface AvailabilityLabels {
  inStock: string;
  outOfStock: string;
  onSale: string;
}

export type FilterSelection = Partial<Record<FilterSource, string[]>>;

export interface FacetBuildRow {
  source: FilterSource;
  label?: string;
  collapsed?: boolean;
}

interface ValueBuildContext {
  facets: CatalogFacets | undefined;
  availability: AvailabilityLabels;
  categoryScopeSlug: string | null;
}

export function facetValuesFor(
  source: FilterSource,
  context: ValueBuildContext,
  selected: readonly string[]
): FilterFacetValue[] {
  const out: FilterFacetValue[] = rawFacetValuesFor(source, context).map((value) => {
    if (value.parent !== undefined && selected.includes(value.parent)) {
      return { ...value, implied: true, disabled: true };
    }
    return {
      ...value,
      ...(value.count === 0 && !selected.includes(value.value) ? { disabled: true } : {}),
    };
  });
  const listed = new Set(out.map((value) => value.value));
  for (const value of selected) {
    if (!listed.has(value)) {
      out.push({ value, label: unlistedLabel(source, value, context.availability), count: 0 });
    }
  }
  return out;
}

function unlistedLabel(
  source: FilterSource,
  value: string,
  availability: AvailabilityLabels
): string {
  if (source !== 'availability') return value;
  if (value === IN_STOCK) return availability.inStock;
  if (value === OUT_OF_STOCK) return availability.outOfStock;
  return value;
}

function rawFacetValuesFor(
  source: FilterSource,
  { facets, categoryScopeSlug }: ValueBuildContext
): FilterFacetValue[] {
  if (facets === undefined) return [];
  if (source === 'category') {
    if (categoryScopeSlug !== null) {
      return childCategoryTerms(facets.categories, categoryScopeSlug);
    }
    if (facets.categoryCounts !== 'rolled-up') return facets.categories.map(flatTermValue);
    return nestCategoryTerms(facets.categories);
  }
  if (source === 'brand') {
    return (facets.brands ?? []).map(({ id, slug, title, count }) => ({
      value: id ?? slug,
      label: title,
      count,
    }));
  }
  if (source === 'collection') {
    return facets.collections.map(flatTermValue);
  }
  const optionKey = optionKeyOf(source);
  if (optionKey === null) return [];
  const option = facets.options.find((candidate) => candidate.key === optionKey);
  return (option?.values ?? []).map((value) => ({
    value: value.value,
    label: value.label,
    count: value.count,
    ...(value.swatch === undefined ? {} : { swatch: value.swatch }),
    ...(value.group === undefined ? {} : { group: value.group }),
  }));
}

export function childCategoryTerms(
  terms: readonly CatalogFacetTerm[],
  categoryScopeSlug: string
): FilterFacetValue[] {
  const current = terms.find((term) => term.slug === categoryScopeSlug);
  if (current === undefined || current.id === '') return [];
  return terms.filter((term) => term.parentId === current.id).map(flatTermValue);
}

function flatTermValue(term: CatalogFacetTerm): FilterFacetValue {
  return { value: term.slug, label: term.title, count: term.count };
}

const MAX_CATEGORY_DEPTH = 6;

export function nestCategoryTerms(terms: readonly CatalogFacetTerm[]): FilterFacetValue[] {
  if (!terms.some((term) => term.parentId !== undefined)) return terms.map(flatTermValue);
  const byId = new Map(terms.map((term) => [term.id, term] as const));

  const topOf = (term: CatalogFacetTerm): CatalogFacetTerm => {
    let top = term;
    const seen = new Set<string>([term.id]);
    for (let depth = 0; depth < MAX_CATEGORY_DEPTH; depth += 1) {
      const parentId = top.parentId;
      if (parentId === null || parentId === undefined || seen.has(parentId)) break;
      const parent = byId.get(parentId);
      if (parent === undefined) break;
      seen.add(parentId);
      top = parent;
    }
    return top;
  };

  const topIdOf = new Map(terms.map((term) => [term.id, topOf(term).id] as const));
  const topIds = new Set(terms.filter((term) => topIdOf.get(term.id) === term.id).map((t) => t.id));
  const tops: CatalogFacetTerm[] = [];
  const childrenOf = new Map<string, CatalogFacetTerm[]>();
  for (const term of terms) {
    const top = topIdOf.get(term.id);
    if (top === undefined || top === term.id || !topIds.has(top)) {
      tops.push(term);
      continue;
    }
    const siblings = childrenOf.get(top);
    if (siblings === undefined) childrenOf.set(top, [term]);
    else siblings.push(term);
  }

  const out: FilterFacetValue[] = [];
  for (const top of tops) {
    out.push(flatTermValue(top));
    for (const child of childrenOf.get(top.id) ?? []) {
      out.push({ ...flatTermValue(child), parent: top.slug });
    }
  }
  return out;
}

export function availabilityFacetValues(
  facets: CatalogFacets | undefined,
  selection: FilterSelection,
  availability: AvailabilityLabels
): FilterFacetValue[] {
  if (facets === undefined) return [];
  const out: FilterFacetValue[] = [];
  if (facets.availability !== undefined) {
    const selected = (selection.availability ?? []).includes(IN_STOCK);
    out.push({
      value: IN_STOCK,
      label: availability.inStock,
      count: facets.availability.in_stock,
      ...(facets.availability.in_stock === 0 && !selected ? { disabled: true } : {}),
    });
  }
  for (const toggle of facets.toggles ?? []) {
    const selected = (selection[toggleSourceFor(toggle.key)] ?? []).length > 0;
    out.push({
      value: toggle.key,
      label: toggle.key === 'on_sale' ? availability.onSale : toggle.label,
      count: toggle.count,
      ...(toggle.count === 0 && !selected ? { disabled: true } : {}),
    });
  }
  const listed = new Set(out.map((value) => value.value));
  for (const value of selection.availability ?? []) {
    if (!listed.has(value)) {
      out.push({ value, label: unlistedLabel('availability', value, availability), count: 0 });
      listed.add(value);
    }
  }
  for (const source of Object.keys(selection)) {
    const key = toggleKeyOf(source);
    if (key === null || listed.has(key) || (selection[source as FilterSource]?.length ?? 0) === 0) {
      continue;
    }
    out.push({ value: key, label: key, count: 0 });
    listed.add(key);
  }
  return out;
}

export function facetTypeFor(
  source: FilterSource,
  values: readonly FilterFacetValue[]
): FilterFacetType {
  if (optionKeyOf(source) === null) return 'list';
  if (values.some((value) => value.swatch !== undefined)) return 'colour';
  if (values.some((value) => value.group !== undefined)) return 'size';
  return 'list';
}

export interface FacetBuildOptions {
  facets: CatalogFacets | undefined;
  selection: FilterSelection;
  availability: AvailabilityLabels;
  categoryScopeSlug: string | null;
  unfilterable: ReadonlySet<string>;
  labelFor: (source: FilterSource) => string;
  colourLayout: FilterFacetLayout;
  sizeGuideHref?: string;
  price: {
    min: number;
    max: number;
    step: number;
    slider: boolean;
    currency: boolean;
    histogram?: number[];
  };
}

export function buildFilterFacets(
  rows: readonly FacetBuildRow[],
  options: FacetBuildOptions
): FilterFacet[] {
  const out: FilterFacet[] = [];
  const seen = new Set<FilterSource>();
  for (const row of rows) {
    const { source } = row;
    if (options.unfilterable.has(source) || seen.has(source)) continue;
    seen.add(source);
    const label = (row.label ?? '').trim() || options.labelFor(source);
    const collapsed = row.collapsed === true;

    if (source === 'price') {
      if (options.price.min === options.price.max) continue;
      out.push({
        id: 'price',
        label,
        type: 'range',
        collapsed,
        min: options.price.min,
        max: options.price.max,
        step: options.price.step,
        currency: options.price.currency,
        slider: options.price.slider,
        ...(options.price.histogram ? { histogram: options.price.histogram } : {}),
      });
      continue;
    }

    if (source === 'availability') {
      const values = availabilityFacetValues(
        options.facets,
        options.selection,
        options.availability
      );
      if (values.length === 0) continue;
      out.push({ id: 'availability', label, type: 'toggle', collapsed, values });
      continue;
    }

    const values = facetValuesFor(source, options, options.selection[source] ?? []);
    const isChosen = (options.selection[source]?.length ?? 0) > 0;
    if (values.length < 2 && !isChosen) continue;
    const type = facetTypeFor(source, values);
    out.push({
      id: queryKeyFor(source),
      label,
      type,
      collapsed,
      values,
      ...(type === 'colour' ? { layout: options.colourLayout } : {}),
      ...(type === 'size' && options.sizeGuideHref ? { sizeGuideHref: options.sizeGuideHref } : {}),
    });
  }
  return out;
}

export function facetSourceMap(rows: readonly FacetBuildRow[]): ReadonlyMap<string, FilterSource> {
  const out = new Map<string, FilterSource>();
  for (const row of rows) {
    if (row.source === 'price' || row.source === 'availability') continue;
    out.set(queryKeyFor(row.source), row.source);
  }
  return out;
}

export function panelSelectionFor(
  selection: FilterSelection,
  priceRange: { min: string; max: string },
  priceSpan: { min: number; max: number }
): UiFilterSelection {
  const out: UiFilterSelection = {};
  for (const [source, values] of Object.entries(selection)) {
    if (!values || values.length === 0) continue;
    if (toggleKeyOf(source) !== null) continue; // folded into `availability` below
    out[queryKeyFor(source as FilterSource)] = values;
  }
  const toggleKeys = Object.keys(selection)
    .filter((source) => (selection[source as FilterSource]?.length ?? 0) > 0)
    .map((source) => toggleKeyOf(source))
    .filter((key): key is string => key !== null);
  if (toggleKeys.length > 0) {
    out.availability = [...(selection.availability ?? []), ...toggleKeys];
  }
  if (priceRange.min !== '' || priceRange.max !== '') {
    out.price = sliderValueFor(priceRange, priceSpan);
  }
  return out;
}

export function applyPanelSelection(
  next: UiFilterSelection,
  context: {
    sources: ReadonlyMap<string, FilterSource>;
    toggleKeys: ReadonlySet<string>;
    priceSpan: PriceSpan;
    appliedPrice: PriceRange;
  }
): { selection: FilterSelection; price: PriceRange } {
  const selection: FilterSelection = {};
  for (const [facetId, raw] of Object.entries(next)) {
    if (facetId === 'price') continue;
    const values = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
    if (facetId === 'availability') {
      const avail = values.filter(
        (value): value is typeof IN_STOCK | typeof OUT_OF_STOCK =>
          value === IN_STOCK || value === OUT_OF_STOCK
      );
      if (avail.length > 0) selection.availability = avail;
      for (const value of values) {
        if (value === IN_STOCK || value === OUT_OF_STOCK) continue;
        if (context.toggleKeys.has(value)) selection[toggleSourceFor(value)] = ['1'];
      }
      continue;
    }
    const source = context.sources.get(facetId);
    if (source !== undefined && values.length > 0) selection[source] = values;
  }
  const priceVal = next.price;
  const pair: [number, number] =
    Array.isArray(priceVal) && typeof priceVal[0] === 'number' && typeof priceVal[1] === 'number'
      ? (priceVal as [number, number])
      : [context.priceSpan.min, context.priceSpan.max];
  const price = rangeFromSlider(pair, context.priceSpan, context.appliedPrice);
  return { selection, price };
}

export function sanitizeAmount(raw: string): string {
  const digits = raw
    .replace(/\D+/g, '')
    .slice(0, 9)
    .replace(/^0+(?=\d)/, '');
  return digits;
}

export interface PriceRange {
  min: string;
  max: string;
}

export const NO_PRICE_RANGE: PriceRange = { min: '', max: '' };

export function hasPriceRange(range: PriceRange): boolean {
  return range.min !== '' || range.max !== '';
}

export function parsePriceRange(raw: string | undefined): PriceRange {
  if (raw === undefined) return NO_PRICE_RANGE;
  const [min = '', max = ''] = raw.split('-');
  return { min: sanitizeAmount(min), max: sanitizeAmount(max) };
}

export function formatPriceRange(range: PriceRange): string | null {
  return hasPriceRange(range) ? `${range.min}-${range.max}` : null;
}

export interface PriceSpan {
  min: number;
  max: number;
}

export function priceSpanOf(items: ReadonlyArray<{ price: { amount: number } }>): PriceSpan | null {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    const amount = item.price.amount;
    if (!Number.isFinite(amount)) continue;
    if (amount < min) min = amount;
    if (amount > max) max = amount;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return { min, max };
}

export function widenPriceSpan(
  current: PriceSpan | null,
  next: PriceSpan | null
): PriceSpan | null {
  if (current === null) return next;
  if (next === null) return current;
  return { min: Math.min(current.min, next.min), max: Math.max(current.max, next.max) };
}

export function spanWithRange(span: PriceSpan, range: PriceRange): PriceSpan {
  const bounds: number[] = [];
  if (range.min !== '') bounds.push(Number(range.min));
  if (range.max !== '') bounds.push(Number(range.max));
  if (bounds.length === 0) return span;
  return widenPriceSpan(span, { min: Math.min(...bounds), max: Math.max(...bounds) }) ?? span;
}

export function sliderValueFor(range: PriceRange, span: PriceSpan): [number, number] {
  const min = range.min === '' ? span.min : Number(range.min);
  const max = range.max === '' ? span.max : Number(range.max);
  return [min, max];
}

export function rangeFromSlider(
  value: readonly [number, number],
  span: PriceSpan,
  applied: PriceRange = NO_PRICE_RANGE
): PriceRange {
  const [wasMin, wasMax] = sliderValueFor(applied, span);
  return {
    min:
      value[0] === wasMin ? applied.min : value[0] <= span.min ? '' : String(Math.round(value[0])),
    max:
      value[1] === wasMax ? applied.max : value[1] >= span.max ? '' : String(Math.round(value[1])),
  };
}

const CURRENCY_PRICE_STEP: Readonly<Record<string, number>> = { ISK: 100 };

export function defaultPriceStep(currency: string | undefined): number {
  return CURRENCY_PRICE_STEP[currency ?? ''] ?? 1;
}

const MIN_PRICE_STOPS = 10;

export function fitPriceStep(step: number, span: PriceSpan): number {
  const width = span.max - span.min;
  if (!(width > 0)) return step;
  return Math.floor(width / MIN_PRICE_STOPS) >= step ? step : 1;
}
