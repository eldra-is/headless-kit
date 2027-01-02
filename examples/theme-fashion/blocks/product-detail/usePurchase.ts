import { computed, onMounted, ref, watch } from 'vue';
import { useToast } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useStorefront } from '../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../app/composables/useStorefrontFeedback';
import { CART_ADD_TOAST_ID, isOutOfStock } from '../../app/storefront/feedback';
import type { StorefrontPrice, StorefrontProduct } from '../../app/storefront/types';
import { isColour, openingVersion, versionsOf } from '../../app/utils/versions';

/** What the shopper has picked of the product on the page, what it costs, and putting it in the cart. A
 *  colour is chosen from the start, since the pictures show one; a size never is. */
export function usePurchase(product: () => StorefrontProduct | null) {
  const { t } = useI18n();
  const { cart, currency } = useStorefront();
  const feedback = useStorefrontFeedback();
  const toast = useToast();
  const activeLocale = useEldraLocale();

  const versions = computed(() => versionsOf(product()));
  const opening = computed(() => openingVersion(versions.value));
  const all = computed(() => product()?.options ?? []);
  const selection = ref<Record<string, string>>({});
  watch(
    all,
    (options) => {
      selection.value = Object.fromEntries(
        options.map((option) => {
          const isGiven = isColour(option) || option.values.length === 1;
          const first = opening.value?.options[option.name] ?? option.values[0]?.value ?? '';
          return [option.name, isGiven ? first : ''];
        })
      );
    },
    { immediate: true }
  );

  /** Whether a value can be bought with everything else the shopper has chosen so far. */
  const isBuyable = (name: string, value: string): boolean =>
    versions.value.some(
      ({ buyable, options }) =>
        buyable &&
        options[name] === value &&
        Object.entries(selection.value).every(
          ([other, chosen]) => other === name || chosen === '' || options[other] === chosen
        )
    );
  const options = computed(() =>
    all.value
      .map((option) => ({
        ...option,
        isColour: isColour(option),
        values: option.values.map((value) => ({
          ...value,
          // A colour stays open when the chosen size is out of it: the sizes show that.
          available:
            versions.value.length === 0
              ? value.available
              : isColour(option)
                ? versions.value.some(
                    (version) => version.buyable && version.options[option.name] === value.value
                  )
                : isBuyable(option.name, value.value),
        })),
      }))
      .filter(({ values, isColour: colour }) => values.length > 1 || colour)
  );

  const version = computed(() =>
    versions.value.find((candidate) =>
      all.value.every(({ name }) => candidate.options[name] === selection.value[name])
    )
  );
  const isChosen = computed(() => all.value.every(({ name }) => selection.value[name] !== ''));

  const price = computed<StorefrontPrice | null>(() => {
    const own = product()?.price ?? null;
    const picked = version.value;
    if (own === null || picked === undefined || picked.price === own.amount) return own;
    return {
      amount: picked.price,
      compareAt: picked.compareAt,
      listPrice: picked.listPrice,
      currency: picked.currency,
      soldInCurrency: picked.soldInCurrency,
    };
  });

  const refused = ref(false);
  watch([product, selection], () => (refused.value = false));
  const soldOut = computed(() => {
    if (refused.value) return true;
    if (versions.value.length === 0) return product()?.stock === 'out';
    if (!versions.value.some(({ buyable }) => buyable)) return true;
    return isChosen.value && version.value?.buyable !== true;
  });

  const mounted = ref(false);
  onMounted(() => (mounted.value = true));
  const busy = computed(() => mounted.value && (cart.pending.value || currency.pending.value));

  async function add(): Promise<void> {
    const buying = product();
    const variantId =
      version.value?.id ?? (versions.value.length === 0 ? buying?.variantId : undefined);
    if (buying === null || !variantId || soldOut.value || currency.pending.value) return;
    const failure = await cart.add({ productId: buying.productId, variantId, quantity: 1 });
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

  return { add, busy, options, price, selection, soldOut };
}
