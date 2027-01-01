import { watch } from 'vue';
import { useToast } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { listFormat } from '@eldrajs/sdk/format/list';
import { useStorefront } from './useStorefront';
import { WISHLIST_TOAST_ID } from '../storefront/feedback';
import type { AccountCartLeftOut } from '../storefront/account';

/** The toast that names the lines of the account's cart signing in could not add. */
export const CART_LEFT_OUT_TOAST_ID = 'account-cart-left-out';
/** The toast that says the browser's wishlist did not all fit on the account at sign-in. */
export const WISHLIST_SIGN_IN_TOAST_ID = 'account-wishlist-sign-in';

const LEFT_OUT_KEYS: Record<string, string> = {
  UNAVAILABLE: 'cart.leftOutUnavailable',
  INSUFFICIENT_STOCK: 'cart.leftOutStock',
  NOT_SOLD_IN_CURRENCY: 'cart.leftOutCurrency',
};

/**
 * What signing in could not do, said once, here, on any page (`app/app.vue`), the way a currency
 * taken away is: the lines of the account's cart left out of the cart on screen, and a wishlist the
 * account could not take all of or a save it refused. Each is set back to `null` once said.
 * `cartHref` is the cart page in the page's language, for a shell with no drawer.
 */
export function useAccountNotices(options: { cartHref: () => string }): void {
  const storefront = useStorefront();
  const cart = storefront.cart;
  const wishlist = storefront.wishlist;
  const toast = useToast();
  const { t, locale } = useI18n();

  const sentences = (lines: AccountCartLeftOut[]): string => {
    const byKey = new Map<string, string[]>();
    for (const line of lines) {
      const key = LEFT_OUT_KEYS[line.reason] ?? 'cart.leftOutOther';
      byKey.set(key, [...(byKey.get(key) ?? []), line.title]);
    }
    const list = listFormat(locale.value, { type: 'conjunction' });
    return [...byKey].map(([key, titles]) => t(key, { items: list.format(titles) })).join(' ');
  };

  watch(
    cart.leftOut,
    (lines) => {
      if (lines === null) return;
      cart.leftOut.value = null;
      if (lines.length === 0) return;
      toast.show({
        id: CART_LEFT_OUT_TOAST_ID,
        variant: 'warning',
        title: t('cart.leftOutTitle'),
        text: sentences(lines),
        action: cart.drawerAvailable.value
          ? {
              label: t('cart.viewCart'),
              onActivate: () => {
                cart.drawerOpen.value = true;
              },
            }
          : { label: t('cart.viewCart'), href: options.cartHref() },
      });
    },
    { immediate: true }
  );

  watch(
    wishlist.notice,
    (notice) => {
      if (notice === null) return;
      wishlist.notice.value = null;
      if (notice.kind === 'full' && notice.atSignIn) {
        toast.show({
          id: WISHLIST_SIGN_IN_TOAST_ID,
          variant: 'warning',
          title: t('wishlist.fullAtSignIn'),
        });
        return;
      }
      // The heart's own "Saved" toast shares this id, so the refusal replaces it in place.
      toast.show({
        id: WISHLIST_TOAST_ID,
        variant: 'warning',
        title: notice.kind === 'full' ? t('wishlist.full') : t('wishlist.changeFailed'),
      });
    },
    { immediate: true }
  );
}
