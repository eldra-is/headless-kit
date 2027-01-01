import { computed, onMounted, ref, watch, type ComputedRef } from 'vue';
import { useEldraLink } from '@eldrajs/theme-vue';
import { useShopReads } from '../../app/composables/useShopReads';
import { useStorefront } from '../../app/composables/useStorefront';
import { authorText } from '../../app/utils/authorText';
import { plainText } from '../../app/utils/plainText';
import { productSlugOf } from '../../app/utils/productSlug';
import { MAX_ITEMS, type DeskThing } from './desk';
import { assignPlaces, type Place } from './places';

export interface DeskProduct extends DeskThing {
  productId: string;
  variantId: string;
  title: string;
  /** What the shelf calls it. */
  label: string;
  url: string;
  currency: string | undefined;
  /** A cut-out that lies on the desk, or the product's own photo on a white tile. */
  picture: string | null;
  isCutOut: boolean;
  place: Place;
}

type DeskItem = NonNullable<EldraBlockData['desk']['items']>[number];

/** The products of the desk as the shop has them now. One that is gone is left out. */
export function useDeskProducts(items: () => readonly DeskItem[] | null | undefined): {
  products: ComputedRef<DeskProduct[]>;
  /** Products of several versions where the shop has not said which one lies on the desk. */
  unclear: ComputedRef<string[]>;
  pending: ComputedRef<boolean>;
} {
  const { catalog } = useStorefront();
  const reads = useShopReads();
  const resolveLink = useEldraLink();

  const wanted = computed(() =>
    (items() ?? []).slice(0, MAX_ITEMS).map((item) => ({
      item,
      handle: productSlugOf(resolveLink(item.product)),
    }))
  );
  // One read for each place on the desk, whatever the merchant puts there later.
  const results = Array.from({ length: MAX_ITEMS }, (_, index) =>
    catalog.product(computed(() => wanted.value[index]?.handle ?? null))
  );

  const read = computed(() =>
    wanted.value.flatMap(({ item, handle }, index) => {
      const product = results[index]!.data.value;
      if (handle === null || product === null || product.handle !== handle) return [];
      const variants = product.variants ?? [];
      const sku = plainText(item.sku);
      const variant =
        variants.length > 1 ? variants.find((one) => one.sku === sku && sku !== '') : variants[0];
      return [
        { item, handle, product, variant, isClear: variant !== undefined || variants.length === 0 },
      ];
    })
  );
  const gone = ref(new Set<string>());
  const found = computed(() =>
    read.value.flatMap(({ item, handle, product, variant, isClear }) => {
      // The desk adds without asking, so it never guesses which version is meant.
      if (!isClear || (variant ?? product.price).soldInCurrency === false) return [];
      const variantId = variant?.id ?? product.variantId;
      const cutOut = item.picture?.url;
      return [
        {
          handle,
          productId: product.productId,
          variantId,
          title: product.title,
          label: authorText(item.label) || product.title,
          url: product.url,
          price: variant?.price ?? product.price.amount,
          currency: variant?.currency ?? product.price.currency,
          onDesk: typeof item.onDesk === 'boolean' ? item.onDesk : undefined,
          soldOut: gone.value.has(variantId) || variant?.buyable === false || !product.available,
          picture: cutOut ?? product.featuredImage?.src ?? null,
          isCutOut: cutOut !== undefined,
          wantedPlace: item.place,
        },
      ];
    })
  );
  const products = computed<DeskProduct[]>(() => {
    const seen = new Set<string>();
    const once = found.value.filter(({ handle }) => !seen.has(handle) && seen.add(handle));
    const places = assignPlaces(once.map(({ wantedPlace }) => wantedPlace));
    return once.map(({ wantedPlace: _, ...product }, index) => ({
      ...product,
      place: places[index]!,
    }));
  });

  // The stock of the day the page was built says little, so it is asked for when the page opens.
  const ids = computed(() => found.value.map(({ variantId }) => variantId).join(' '));
  onMounted(() =>
    watch(
      ids,
      async (wantedIds) => {
        const answer = await reads.stock(wantedIds === '' ? [] : wantedIds.split(' '));
        if (ids.value !== wantedIds) return;
        gone.value = new Set(
          answer.filter(({ available }) => !available).map(({ variantId }) => variantId)
        );
      },
      { immediate: true }
    )
  );

  return {
    products,
    unclear: computed(() =>
      read.value.filter(({ isClear }) => !isClear).map(({ product }) => product.title)
    ),
    pending: computed(() =>
      results.some(({ pending }, index) => wanted.value[index]?.handle != null && pending.value)
    ),
  };
}
