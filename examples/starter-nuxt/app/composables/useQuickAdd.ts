import { ref, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useToast } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useProductRead } from './useProductRead';
import { useStorefront } from './useStorefront';
import { useStorefrontFeedback } from './useStorefrontFeedback';
import { CART_ADD_TOAST_ID, isNoLongerSold, type StorefrontFailure } from '../storefront/feedback';
import type { StorefrontProduct } from '../storefront/types';

type QuickAddItem = Pick<StorefrontProduct, 'handle'> &
  Partial<Pick<StorefrontProduct, 'variantIds' | 'productId'>>;

/**
 * A product card's "+ Add": puts one of the card's only variant in the cart, or, when the card does
 * not know it, reads the product and adds its default variant, and says so in the shared cart toast — "Added to
 * cart", with "View cart" opening the cart drawer when the page has one, else linking to `/cart`.
 * A product with nothing to add, or an add the cart refuses, reports through the same toast.
 *
 * Shared by every block that draws `ProductCard`s with `quick-add` on (product-carousel,
 * collection-grid, search), so the button does the same thing everywhere. Not a Nuxt global: a
 * plain composable over `useStorefront()`, so blocks may call it.
 */
export function useQuickAdd(): {
  busy: Ref<boolean>;
  add: (item: QuickAddItem) => Promise<void>;
} {
  const { t } = useI18n();
  const storefront = useStorefront();
  const toast = useToast();
  const feedback = useStorefrontFeedback();
  const activeLocale = useEldraLocale();

  const readProduct = useProductRead();
  const busy = ref(false);

  function report(failure: StorefrontFailure | null): void {
    if (failure !== null) {
      feedback.report(failure, { id: CART_ADD_TOAST_ID });
      return;
    }
    const cart = storefront.cart;
    toast.show({
      id: CART_ADD_TOAST_ID,
      title: t('cart.added'),
      action: cart.drawerAvailable.value
        ? {
            label: t('cart.viewCart'),
            onActivate: () => {
              cart.drawerOpen.value = true;
            },
          }
        : { label: t('cart.viewCart'), href: activeLocale.path('/cart') },
    });
  }

  async function add(item: QuickAddItem): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    try {
      const cart = storefront.cart;
      const addOne = ({ productId, variantId }: { productId: string; variantId: string }) =>
        cart.add({ productId, variantId, quantity: 1 });
      const only = item.variantIds?.length === 1 ? item.variantIds[0] : undefined;
      if (only !== undefined && item.productId) {
        const failure = await addOne({ productId: item.productId, variantId: only });
        // A card built earlier can name a variant that has been replaced since.
        if (!isNoLongerSold(failure)) {
          report(failure);
          return;
        }
      }
      const product = await readProduct(item.handle);
      if (product === null || product.variantId === '') {
        feedback.report(null, { id: CART_ADD_TOAST_ID });
        return;
      }
      report(await addOne(product));
    } finally {
      busy.value = false;
    }
  }

  return { busy, add };
}
