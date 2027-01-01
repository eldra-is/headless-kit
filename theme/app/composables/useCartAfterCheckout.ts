import { onBeforeUnmount, onMounted, watch } from 'vue';
import { useStorefront } from './useStorefront';

/**
 * Reads the cart again when the shopper is back from the checkout, which is another site and may
 * have been paid in another tab: a page restored from the back/forward cache, a tab shown again,
 * the drawer opened. A page load reads the cart by itself. The store decides whether there is
 * anything to read (`cart.recheck`), so a shopper who never went to the checkout costs no request.
 */
export function useCartAfterCheckout(): void {
  const cart = useStorefront().cart;
  const recheck = (): void => void cart.recheck();
  const onPageShow = (event: PageTransitionEvent): void => {
    if (event.persisted) recheck();
  };
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') recheck();
  };

  watch(cart.drawerOpen, (open) => {
    if (open) recheck();
  });
  onMounted(() => {
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('pageshow', onPageShow);
    document.removeEventListener('visibilitychange', onVisibility);
  });
}
