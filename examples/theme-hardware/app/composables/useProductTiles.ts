import { computed, type ComputedRef } from 'vue';
import { useMoney } from '../storefront/money';
import {
  toProductCardEntries,
  type ProductCardEntry,
  type ProductCardSource,
} from '../storefront/toProductCard';
import { useStorefront } from './useStorefront';

/** What `ProductTile` draws, out of the products a read answered. */
export function useProductTiles(
  items: () => readonly ProductCardSource[] | null | undefined,
  revalidating: () => boolean = () => false
): ComputedRef<ProductCardEntry[]> {
  const money = useMoney();
  const { currency } = useStorefront();
  return computed(() =>
    toProductCardEntries(items(), {
      minorUnits: money.minor,
      shopperCurrency: currency.active.value,
      revalidating: revalidating(),
    })
  );
}
