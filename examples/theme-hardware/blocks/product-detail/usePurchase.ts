import { computed, onMounted, ref, watch } from 'vue';
import { useToast } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useStorefront } from '../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../app/composables/useStorefrontFeedback';
import { CART_ADD_TOAST_ID, isOutOfStock } from '../../app/storefront/feedback';
import type {
  StorefrontPrice,
  StorefrontProduct,
  StorefrontProductVariant,
} from '../../app/storefront/types';
import { findVariant, valueAvailable, type SelectableVariant, type Selection } from './selection';

/** The most of one product a shopper can ask for at once when the shop counts no stock of it. */
const UNCOUNTED_MAX = 99;

/** What the shopper has picked of the product on the page, what it costs, and putting it in the cart. */
export function usePurchase(product: () => StorefrontProduct | null) {
  const { t } = useI18n();
  const { cart, currency } = useStorefront();
  const feedback = useStorefrontFeedback();
  const toast = useToast();
  const activeLocale = useEldraLocale();

  const variants = computed(() => {
    const all = (product()?.variants ?? []).filter(
      (variant): variant is StorefrontProductVariant & SelectableVariant =>
        Boolean(variant.id) && variant.options !== undefined && variant.buyable !== undefined
    );
    const sold = all.filter(({ soldInCurrency }) => soldInCurrency !== false);
    return sold.length > 0 ? sold : all;
  });
  const names = computed(() => (product()?.options ?? []).map(({ name }) => name));

  const selection = ref<Selection>({});
  watch(
    () => product()?.options ?? [],
    (options) => {
      const opening = variants.value.find(({ id }) => id === product()?.variantId);
      selection.value = Object.fromEntries(
        options.map(({ name, values }) => {
          const first = values.find(({ available }) => available) ?? values[0];
          return [name, opening?.options[name] ?? first?.value ?? ''];
        })
      );
    },
    { immediate: true }
  );
  const options = computed(() =>
    (product()?.options ?? [])
      .map((option, index) => ({
        ...option,
        values: option.values.map((value) => ({
          ...value,
          available:
            variants.value.length === 0
              ? value.available
              : valueAvailable(variants.value, names.value, index, value.value, selection.value),
        })),
      }))
      // One kind is no choice: it is in the facts of the product.
      .filter(({ values }) => values.length > 1)
  );
  const variant = computed(() => findVariant(variants.value, names.value, selection.value));
  // A combination the shop does not make has no id, and so no stock in any shop.
  const variantId = computed(() =>
    variants.value.length > 0 ? (variant.value?.id ?? '') : (product()?.variantId ?? '')
  );
  const variantLabel = computed(() =>
    options.value
      .map(({ name, values }) => values.find(({ value }) => value === selection.value[name])?.label)
      .filter(Boolean)
      .join(', ')
  );

  const price = computed<StorefrontPrice | null>(() => {
    const own = product()?.price ?? null;
    const picked = variant.value;
    const opening = variants.value.find(({ id }) => id === product()?.variantId);
    if (own === null || picked === undefined || picked.price === opening?.price) return own;
    return {
      amount: picked.price,
      compareAt: picked.compareAt,
      listPrice: picked.listPrice,
      currency: picked.currency,
      soldInCurrency: picked.soldInCurrency,
    };
  });

  const refused = ref(false);
  watch([product, variantId], () => (refused.value = false));
  const inventory = computed(() => variant.value?.inventory ?? product()?.inventory ?? null);
  const soldOut = computed(() => {
    const stock = variant.value?.stock ?? product()?.stock;
    if (refused.value || stock === 'out') return true;
    if (variants.value.length > 0 && variant.value?.buyable !== true) return true;
    return inventory.value === 0 && stock !== 'preorder';
  });
  const max = computed(() => (inventory.value ? inventory.value : UNCOUNTED_MAX));
  const quantity = ref(1);
  watch(max, (most) => (quantity.value = Math.min(quantity.value, most)));

  const mounted = ref(false);
  onMounted(() => (mounted.value = true));
  const busy = computed(() => mounted.value && (cart.pending.value || currency.pending.value));

  async function add(): Promise<void> {
    const buying = product();
    if (buying === null || soldOut.value || variantId.value === '' || currency.pending.value)
      return;
    const failure = await cart.add({
      productId: buying.productId,
      variantId: variantId.value,
      quantity: quantity.value,
    });
    if (failure !== null) {
      refused.value = isOutOfStock(failure);
      feedback.report(failure, { id: CART_ADD_TOAST_ID });
    } else if (cart.drawerAvailable.value) {
      cart.drawerOpen.value = true;
    } else {
      toast.show({
        id: CART_ADD_TOAST_ID,
        title: t('cart.added'),
        action: { label: t('cart.viewCart'), href: activeLocale.path('/cart') },
      });
    }
  }

  return { add, busy, max, options, price, quantity, selection, soldOut, variantId, variantLabel };
}
