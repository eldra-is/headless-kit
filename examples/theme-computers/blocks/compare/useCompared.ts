import { computed, onMounted, ref, watch, type ComputedRef } from 'vue';
import { useCompare } from '../../app/composables/useCompare';
import { useStorefront } from '../../app/composables/useStorefront';
import { handlesIn, MAX_COMPARED } from '../../app/storefront/compare';
import { describe, type Spec } from '../../app/storefront/specs';
import type { StorefrontProduct, StorefrontVariantStock } from '../../app/storefront/types';

export interface Compared {
  product: StorefrontProduct;
  specs: Spec[];
  stock: StorefrontVariantStock | undefined;
}

/** The products to compare: those the address names, or those this visitor has chosen. */
export function useCompared(): {
  products: ComputedRef<Compared[]>;
  pending: ComputedRef<boolean>;
  /** Whether the stock is still being asked for. */
  stockPending: ComputedRef<boolean>;
  /** The address of the top category they belong under. */
  category: ComputedRef<string | null>;
  remove(handle: string): void;
} {
  const { catalog, route, shops } = useStorefront();
  const compare = useCompare();

  // A built page is the same for everyone, so whose comparison it is comes with the browser.
  const mounted = ref(false);
  onMounted(() => (mounted.value = true));
  const handles = computed(() => {
    if (!mounted.value) return [];
    const inAddress = handlesIn(route.filters.p);
    return inAddress.length > 0 ? inAddress : compare.handles.value;
  });
  const results = Array.from({ length: MAX_COMPARED }, (_, index) =>
    catalog.product(computed(() => handles.value[index] ?? null))
  );

  const stock = ref<StorefrontVariantStock[]>([]);
  const stockOf = ref('');
  // What has been read stays read, so taking one away leaves the others where they are.
  const known = ref(new Map<string, StorefrontProduct>());
  for (const { data } of results) {
    watch(data, (product) => product && known.value.set(product.handle, product), {
      immediate: true,
      flush: 'sync',
    });
  }
  const found = computed(() => handles.value.flatMap((handle) => known.value.get(handle) ?? []));
  const ids = computed(() => found.value.map(({ variantId }) => variantId).join(' '));
  onMounted(() =>
    watch(
      ids,
      async (wanted) => {
        if (wanted === '') return;
        const places = await shops.stock(wanted.split(' ')).catch(() => []);
        if (ids.value !== wanted) return;
        stock.value = places;
        stockOf.value = wanted;
      },
      { immediate: true }
    )
  );

  return {
    products: computed(() =>
      found.value.map((product) => ({
        product,
        specs: describe(product.descriptionDoc, product.description).specs,
        stock: stock.value.find(({ variantId }) => variantId === product.variantId),
      }))
    ),
    pending: computed(
      () =>
        !mounted.value ||
        results.some(
          ({ pending, loading }, index) =>
            handles.value[index] !== undefined &&
            !known.value.has(handles.value[index]) &&
            (pending.value || loading.value)
        )
    ),
    stockPending: computed(() => stockOf.value !== ids.value),
    category: computed(() => found.value[0]?.categoryTrail[0]?.href ?? null),
    remove(handle) {
      if (handlesIn(route.filters.p).length > 0) {
        const left = handles.value.filter((one) => one !== handle);
        route.setQuery({ p: left.length === 0 ? null : left.join(',') });
      }
      compare.remove(handle);
    },
  };
}
