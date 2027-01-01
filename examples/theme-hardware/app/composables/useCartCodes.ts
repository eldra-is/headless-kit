import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StorefrontAck, StorefrontCartCode } from '../storefront/types';
import { useStorefront } from './useStorefront';
import { useStorefrontFeedback } from './useStorefrontFeedback';

/** What the platform says when it does not name how many codes a cart holds. */
const MOST_CODES = 6;

export interface CartCode extends StorefrontCartCode {
  name: string;
  /** What the button that takes it off is called. */
  removeLabel: string;
}

/** The discount codes and gift cards of the cart. One field takes both; the platform says which it is. */
export function useCartCodes(): {
  discounts: ComputedRef<CartCode[]>;
  giftCards: ComputedRef<CartCode[]>;
  /** An older platform holds one code only, so the field goes while there is one. */
  showField: ComputedRef<boolean>;
  applying: Ref<boolean>;
  /** Why the last code was refused, as a sentence, or an empty text. */
  refusal: Ref<string>;
  /** Whether the code was taken. */
  apply(entered: unknown): Promise<boolean>;
  takeOff(id: string): Promise<boolean>;
} {
  const { t } = useI18n();
  const { cart } = useStorefront();
  const feedback = useStorefrontFeedback();

  const codes = computed((): CartCode[] => {
    const totals = cart.totals.value;
    const only = totals?.discount;
    const all: StorefrontCartCode[] =
      totals?.codes ?? (only ? [{ id: only.code, kind: 'discount', ...only }] : []);
    return all.map((code) =>
      code.kind === 'giftCard'
        ? {
            ...code,
            name: t('cart.giftCard', { last4: code.code }),
            removeLabel: t('cart.removeGiftCard', { last4: code.code }),
          }
        : { ...code, name: code.code, removeLabel: t('cart.removeCode', { code: code.code }) }
    );
  });

  function sentenceFor(ack: StorefrontAck, code: string): string {
    switch (ack.errorId) {
      case 'CART_GIFT_CARD_EXHAUSTED':
        return t('cart.codeErrors.giftCardExhausted');
      case 'CART_GIFT_CARD_ALREADY_APPLIED':
        return t('cart.codeErrors.giftCardAlreadyApplied');
      case 'CART_GIFT_CARD_UNAVAILABLE':
        return t('cart.codeErrors.giftCardUnavailable');
      case 'CART_DISCOUNT_EXHAUSTED':
        return t('cart.codeErrors.discountExhausted');
      case 'CART_DISCOUNT_ALREADY_APPLIED':
        return t('cart.codeErrors.discountAlreadyApplied');
      case 'CART_DISCOUNT_NOT_COMBINABLE':
        if (ack.blockingCode) {
          return t('cart.codeErrors.discountNotCombinable', { code: ack.blockingCode });
        }
        break;
      case 'CART_DISCOUNT_CODES_LIMIT_REACHED':
        return t('cart.codeErrors.discountCodesLimitReached', { limit: ack.limit ?? MOST_CODES });
      case 'CART_DISCOUNT_TOO_MANY_ATTEMPTS':
        return t('cart.codeErrors.discountTooManyAttempts');
    }
    if (ack.reason === 'unsupported') return t('cart.applyUnsupported');
    if (ack.reason === 'failed') return t('cart.applyFailed');
    if (ack.reason === 'customerPrices') return t('cart.codeNotWithYourPrices');
    return t('cart.invalidCode', { code });
  }

  const applying = ref(false);
  const refusal = ref('');
  async function apply(entered: unknown): Promise<boolean> {
    const code = String(entered ?? '')
      .trim()
      .toUpperCase();
    if (applying.value || code === '') return false;
    applying.value = true;
    const answer = await cart.applyDiscount(code);
    applying.value = false;
    refusal.value = answer.ok ? '' : sentenceFor(answer, code);
    return answer.ok;
  }
  async function takeOff(id: string): Promise<boolean> {
    const failure = await cart.removeDiscount(id);
    if (failure !== null) feedback.report(failure, { id: 'cart-discount' });
    return failure === null;
  }

  return {
    discounts: computed(() => codes.value.filter(({ kind }) => kind === 'discount')),
    giftCards: computed(() => codes.value.filter(({ kind }) => kind === 'giftCard')),
    showField: computed(() => cart.totals.value?.codes !== undefined || codes.value.length === 0),
    applying,
    refusal,
    apply,
    takeOff,
  };
}
