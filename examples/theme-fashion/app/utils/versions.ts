/** The versions of a product, read the way a shopper picks them: a colour, then a size. */
import type {
  StorefrontMedia,
  StorefrontProduct,
  StorefrontProductOption,
  StorefrontProductVariant,
} from '../storefront/types';

export type Version = StorefrontProductVariant & {
  id: string;
  options: Record<string, string>;
  buyable: boolean;
};

/** The versions the shop sells in the visitor's currency. */
export function versionsOf(product: StorefrontProduct | null): Version[] {
  const all = (product?.variants ?? []).filter(
    (variant): variant is Version =>
      Boolean(variant.id) && variant.options !== undefined && variant.buyable !== undefined
  );
  const sold = all.filter(({ soldInCurrency }) => soldInCurrency !== false);
  return sold.length > 0 ? sold : all;
}

export const isColour = ({ kind, type }: StorefrontProductOption): boolean =>
  kind === 'color' || type === 'swatches';

/** The choice a shopper has to make: the last one with more than one value that is not a colour. */
export const sizeOption = (
  product: StorefrontProduct | null
): StorefrontProductOption | undefined =>
  (product?.options ?? []).filter((option) => !isColour(option) && option.values.length > 1).at(-1);

/** The version a product is shown in: the first that can be bought. */
export const openingVersion = (versions: readonly Version[]): Version | undefined =>
  versions.find(({ buyable }) => buyable) ?? versions[0];

/** The pictures of a chosen value first, then those of no value, and never the ones of another. */
export function picturesFor(
  product: StorefrontProduct,
  selection: Record<string, string>
): StorefrontMedia[] {
  const sets = product.optionImages ?? [];
  const own = sets.filter(({ option, value }) => selection[option] === value);
  const chosen = own.flatMap(({ images }) => images);
  if (chosen.length === 0) return product.images;
  const taken = new Set(sets.flatMap(({ images }) => images.map(({ src }) => src)));
  return [...chosen, ...product.images.filter(({ src }) => !taken.has(src))];
}
