import { computed, onMounted, ref, watch, type ComputedRef } from 'vue';
import { useCompare } from '../../app/composables/useCompare';
import { useShopReads } from '../../app/composables/useShopReads';
import { useStorefront } from '../../app/composables/useStorefront';
import { handlesIn, MAX_COMPARED } from '../../app/storefront/compare';
import type { FoundCategory, VariantStock } from '../../app/storefront/shopReads';
import { describe, type Spec } from '../../app/storefront/specs';
import type { StorefrontProduct } from '../../app/storefront/types';

export interface Compared {
  product: StorefrontProduct;
  specs: Spec[];
  stock: VariantStock | undefined;
}

/** The products to compare: those the address names, or those this visitor has chosen. */
export function useCompared(): {
  products: ComputedRef<Compared[]>;
  pending: ComputedRef<boolean>;
  /** Whether the stock is still being asked for. */
  stockPending: ComputedRef<boolean>;
  category: ComputedRef<FoundCategory | null>;
  remove(handle: string): void;
} {
  const { catalog, route } = useStorefront();
  const reads = useShopReads();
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

  const stock = ref<VariantStock[]>([]);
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
  const category = ref<FoundCategory | null>(null);
  onMounted(() =>
    watch(
      ids,
      async (wanted) => {
        if (wanted === '') return;
        const [places, department] = await Promise.all([
          reads.stock(wanted.split(' ')),
          reads.department(handles.value[0]!),
        ]);
        if (ids.value !== wanted) return;
        stock.value = places;
        stockOf.value = wanted;
        category.value = department;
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
    category: computed(() => category.value),
    remove(handle) {
      if (handlesIn(route.filters.p).length > 0) {
        const left = handles.value.filter((one) => one !== handle);
        route.setQuery({ p: left.length === 0 ? null : left.join(',') });
      }
      compare.remove(handle);
    },
  };
}
