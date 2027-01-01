import { computed, type ComputedRef } from 'vue';
import { currencyTextAttributes, liveSoldAttributes } from '@eldrajs/sdk/live';
import { useStorefront } from './useStorefront';

type Marks = Record<string, string>;

/**
 * A shop that sells in several currencies has one built page for them all: a site router shows the price,
 * or the line that says the product is not sold in the visitor's. `marked` says that both must be there.
 */
export function useSoldIn(
  productId: () => string | null | undefined,
  text: (currency: string) => string
): {
  marked: ComputedRef<boolean>;
  soldMarks: ComputedRef<Marks>;
  notSoldMarks: ComputedRef<Marks>;
} {
  const { currency } = useStorefront();
  const marked = computed(() => currency.offered.value.length > 1 && Boolean(productId()));
  const marks = (when: boolean): Marks =>
    marked.value ? liveSoldAttributes({ kind: 'product', id: productId()!, when }) : {};
  return {
    marked,
    soldMarks: computed(() => marks(true)),
    notSoldMarks: computed(() =>
      marked.value
        ? {
            ...marks(false),
            ...currencyTextAttributes(
              Object.fromEntries(currency.offered.value.map((code) => [code, text(code)]))
            ),
          }
        : {}
    ),
  };
}
