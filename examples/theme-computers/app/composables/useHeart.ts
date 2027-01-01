import { computed, type ComputedRef } from 'vue';
import { useToast } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { WISHLIST_TOAST_ID } from '../storefront/feedback';
import { useWishlist } from './useWishlist';

/** The heart on a product: whether it is saved, its name, and what a press of it does. */
export function useHeart(product: () => { handle: string; title: string; productId?: string } | null): {
  saved: ComputedRef<boolean>;
  label: ComputedRef<string>;
  toggle(): void;
} {
  const { t } = useI18n();
  const wishlist = useWishlist();
  const toast = useToast();
  const locale = useEldraLocale();
  const saved = computed(() => wishlist.has(product()?.handle ?? ''));
  return {
    saved,
    label: computed(() => {
      const title = product()?.title ?? '';
      return saved.value ? t('tile.unsave', { title }) : t('tile.save', { title });
    }),
    toggle() {
      const one = product();
      if (one === null) return;
      const isSaved = wishlist.toggle(one.handle, one.productId);
      toast.show({
        id: WISHLIST_TOAST_ID,
        title: isSaved ? t('wishlist.saved') : t('wishlist.removed'),
        action: isSaved
          ? { label: t('wishlist.view'), href: locale.path('/wishlist') }
          : undefined,
      });
    },
  };
}
