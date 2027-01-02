import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SlotPicture } from '../../app/components/UiImageSlot.vue';
import { useStorefront } from '../../app/composables/useStorefront';
import { collectionSelector } from '../../app/storefront/collectionSelector';
import { productReferenceSlug } from '../../app/storefront/productReference';
import type { StorefrontPrice, StorefrontProduct } from '../../app/storefront/types';
import { openingVersion, sizeOption, versionsOf, type Version } from '../../app/utils/versions';

export const MAX_PIECES = 5;

export interface WrittenPiece {
  product?: unknown;
  x?: number | null;
  y?: number | null;
  picture?: SlotPicture;
}
export interface Size {
  value: string;
  label: string;
  version: Version | undefined;
}
export interface Piece {
  product: StorefrontProduct;
  picture: SlotPicture | undefined;
  mark: { x: number; y: number } | null;
  /** Empty when there is nothing to choose. */
  sizes: Size[];
  oneSize: string;
  soldOut: boolean;
  /** What goes in the cart, once a size is chosen. */
  variantId: string | null;
  price: StorefrontPrice;
}

/** The pieces that can be shown, each with what the shopper has chosen of it. */
export function usePieces(
  written: () => readonly WrittenPiece[] | undefined,
  collection: () => EldraCollectionReference | null | undefined
) {
  const { catalog } = useStorefront();
  const { t } = useI18n();
  const collected = catalog.collectionProducts(
    computed(() => collectionSelector(collection())),
    computed(() => ({ page: 1, pageSize: MAX_PIECES }))
  );
  /** A piece without a product of its own is the next one of the collection. */
  const items = computed(() => {
    const own = (written() ?? []).map((piece) => ({
      ...piece,
      handle: productReferenceSlug(piece.product),
    }));
    const taken = new Set(own.map(({ handle }) => handle));
    const rest = (collected.data.value?.items ?? []).filter(({ handle }) => !taken.has(handle));
    return [
      ...own.map((piece) => ({ ...piece, handle: piece.handle ?? rest.shift()?.handle ?? null })),
      ...rest.map(({ handle }): WrittenPiece & { handle: string } => ({ handle })),
    ].slice(0, MAX_PIECES);
  });
  const reads = Array.from({ length: MAX_PIECES }, (_, index) =>
    catalog.product(computed(() => items.value[index]?.handle ?? null))
  );
  /** The size chosen of each product, by its handle. */
  const chosen = reactive<Record<string, string>>({});

  const pieces = computed<Piece[]>(() =>
    items.value.flatMap(({ x, y, picture }, index) => {
      const product = reads[index]!.data.value;
      if (product === null || product.price.soldInCurrency === false) return [];
      const versions = versionsOf(product);
      const opening = openingVersion(versions);
      const option = sizeOption(product);
      const sizes = (option?.values ?? []).map(({ value, label }) => ({
        value,
        label,
        version: versions.find((version) =>
          Object.entries({ ...opening?.options, [option!.name]: value }).every(
            ([name, wanted]) => version.options[name] === wanted
          )
        ),
      }));
      const picked =
        sizes.length === 0
          ? opening
          : sizes.find(({ value }) => value === chosen[product.handle])?.version;
      const priced = picked ?? opening;
      const soldOut = versions.length > 0 ? opening?.buyable !== true : !product.available;
      return [
        {
          product,
          picture: picture?.url ? picture : { url: product.images[0]?.src },
          mark: typeof x === 'number' && typeof y === 'number' ? { x, y } : null,
          sizes,
          oneSize:
            product.options.find((one) => one.values.length === 1 && one.type === 'pills')
              ?.values[0]?.label ?? t('product.oneSize'),
          soldOut,
          variantId: sizes.length === 0 ? (opening?.id ?? product.variantId) : (picked?.id ?? null),
          price: priced
            ? { amount: priced.price, compareAt: priced.compareAt, currency: priced.currency }
            : product.price,
        },
      ];
    })
  );
  return { pieces, chosen };
}
