<script setup lang="ts">
/**
 * The cart page's order summary: the discount code, the totals, Check out, the note and the payment
 * icons (spec `02-blocks.md` "Cart" → Layout, "Summary"). An `<aside>` labelled by its own `h2`,
 * sticky beside the items from 64rem of container width.
 *
 * **Codes.** One field takes a discount code or a gift card; the platform says which it is. What is on
 * the cart is a `role="status"` line: a check icon, "Applied:" and a removable `Chip` each, whose
 * remove button says what it removes ("Remove discount code WINTER15"). Each discount code has a row
 * of its own among the totals, and each gift card one under the total, before what is left to pay. The
 * field stays, since a cart holds several; a platform that holds one discount code only (no
 * `totals.codes`) hides it while one is applied. A refused code marks the `Input`
 * invalid — but only when the backend actually refused the *code*; a request that failed or a
 * backend with no discount support gets its own message and leaves the field alone (see
 * `useCartCodes`). Either way it is a `role="alert"` linked by `aria-describedby`: the error is the block's
 * own element rather than `FieldWrapper`'s `error` prop, because the wrapper's error row is a plain
 * `<p>` (correct for a field the shopper is still filling in, but the spec asks for an alert here) —
 * the same "hand-written row reusing `FieldError`'s recipe" the `newsletter` block already uses for
 * its consent error. The entry is a vee-validate `Form` with no rule of its own (an empty code does
 * nothing, and the code is the platform's to judge): a refused code is a server error on the field
 * (`apiErrors`), which marks it invalid and goes when the code is edited, as the alert does.
 *
 * **Money.** Every amount is a `<Price>`, which formats from the store's own currency and locale —
 * including the discount row, passed as a negative amount so the minus sign is the locale's own.
 * Shipping is the one row that can be words instead of a number: `null` reads "Calculated at
 * checkout" and `0` reads "Free" (`app/storefront/types.ts`).
 *
 * **Check out** is a link styled as a primary `lg` button, so it is a navigation the browser can
 * open in a new tab. With no checkout URL from the store there is nothing to link to, and a button
 * that goes nowhere is worse than none, so the row renders nothing at all until the store has one.
 */
import { computed, ref } from 'vue';
import { Button, Chip, FieldWrapper, Price } from '@eldrajs/ui';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useCartCodes } from '../../../app/composables/useCartCodes';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useI18n } from 'vue-i18n';
import { useUiId } from '../../../app/composables/useUiId';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { useMoney } from '../../../app/storefront/money';
import CheckoutButton from './CheckoutButton.vue';
import type { ThemeIconName } from '../../../app/icons';

const props = withDefaults(
  defineProps<{
    /** The `h2` this `<aside>` is labelled by — the id is the host block's, so it stays unique. */
    headingId: string;
    showDiscount?: boolean;
    showPaymentIcons?: boolean;
    note?: string;
  }>(),
  { showDiscount: true, showPaymentIcons: true, note: '' }
);

const { t } = useI18n();
/** Totals are major units (`app/storefront/types.ts`); `<Price>` reads minor. */
const money = useMoney();
const cart = useStorefront().cart;

const uid = useUiId();
const errorId = `cart-discount-error-${uid}`;

const totals = computed(() => cart.totals.value);
const { discounts, giftCards, showField, applying, refusal, codeAtFault, ...codes } =
  useCartCodes();
const applied = computed(() => [...discounts.value, ...giftCards.value]);

/** One row per code that takes something off. */
const discountRows = computed(() =>
  discounts.value
    .filter((code) => code.amount > 0)
    .map((code) => ({ label: t('cart.discount', { code: code.code }), amount: code.amount }))
);

/** A new, empty entry after a code is applied: the form is re-keyed. */
const round = ref(0);
/** A refused code, on the field (the `Form`'s `apiErrors`), so the field reads invalid. A request that
 *  failed is not the field's fault, and the alert says so. */
const codeRefusal = computed((): Record<string, string> =>
  refusal.value !== '' && codeAtFault.value ? { discountCode: refusal.value } : {}
);

async function onApply(values: FormValues): Promise<void> {
  if (await codes.apply(values.discountCode)) round.value += 1;
}

/** Spec Accessibility: "The payment icons are one image labelled 'We accept Visa, Mastercard,
 *  PayPal and Apple Pay'" — one `role="img"`, not four named marks. Tabler ships no
 *  `brand-apple-pay`, so Apple Pay is `brand-apple` (the same decision the `trust-strip` block
 *  records); the name above is what says which methods these are. */
/** Typed against the theme's own icon set, so a name it does not bundle is a type error. */
const PAYMENT_ICONS: ThemeIconName[] = [
  'brand-visa',
  'brand-mastercard',
  'brand-paypal',
  'brand-apple',
];

const ROW_CLASS = 'flex items-baseline justify-between gap-4';
const LABEL_CLASS = 'text-muted text-body-sm';
const VALUE_CLASS = 'text-text text-body-sm font-medium tabular-nums';
</script>

<template>
  <aside
    :aria-labelledby="props.headingId"
    class="bg-surface @content:sticky @content:top-6 grid gap-5 rounded-lg p-6"
  >
    <h2 :id="props.headingId" class="text-text text-base font-semibold">{{ t('cart.summary') }}</h2>

    <template v-if="props.showDiscount">
      <div
        v-if="applied.length > 0"
        role="status"
        class="text-body-sm flex flex-wrap items-center gap-x-2 gap-y-2"
      >
        <span class="text-success flex items-center gap-1 font-semibold">
          <EldraIcon name="circle-check" size="sm" class="shrink-0" />
          {{ t('cart.applied') }}
        </span>
        <Chip
          v-for="code in applied"
          :key="code.id"
          size="sm"
          removable
          :label="code.name"
          :messages="{ removeTag: () => code.removeLabel }"
          @remove="() => void codes.takeOff(code.id)"
        />
        <span
          v-for="code in applied.filter((one) => one.amount === 0)"
          :key="`nothing-${code.id}`"
          class="text-muted basis-full"
          >{{ t('cart.codeChangesNothing', { code: code.name }) }}</span
        >
      </div>

      <Form
        v-if="showField"
        :key="round"
        layout="inline"
        :aria-label="t('cart.discountCode')"
        :submitting="applying"
        :summary="false"
        :api-errors="codeRefusal"
        @submit="onApply"
      >
        <FieldWrapper :label="t('cart.discountCode')">
          <FieldInput
            name="discountCode"
            autocomplete="off"
            :placeholder="t('cart.discountPlaceholder')"
            :described-by="refusal !== '' ? errorId : undefined"
            :classes="{ control: 'uppercase' }"
            @update:model-value="codes.forgetRefusal()"
          />
        </FieldWrapper>
        <p
          v-if="refusal !== ''"
          :id="errorId"
          role="alert"
          class="text-field-note text-danger flex basis-full items-start gap-1.5 font-medium"
        >
          <EldraIcon name="alert-circle" size="sm" class="shrink-0" />
          <span>{{ refusal }}</span>
        </p>
        <template #actions>
          <Button type="submit" variant="outline">{{ t('cart.apply') }}</Button>
        </template>
      </Form>
    </template>

    <dl v-if="totals" class="grid gap-2">
      <div :class="ROW_CLASS">
        <dt :class="LABEL_CLASS">{{ t('cart.subtotal') }}</dt>
        <dd :class="VALUE_CLASS">
          <Price :amount="money.minor(totals.subtotal)" size="sm" class="inline" />
        </dd>
      </div>
      <div v-for="row in discountRows" :key="row.label" :class="ROW_CLASS">
        <dt :class="LABEL_CLASS">{{ row.label }}</dt>
        <dd :class="VALUE_CLASS">
          <Price
            :amount="money.minor(-row.amount)"
            size="sm"
            class="inline"
            :classes="{ current: 'text-success' }"
          />
        </dd>
      </div>
      <div :class="ROW_CLASS">
        <dt :class="LABEL_CLASS">{{ t('cart.shipping') }}</dt>
        <dd :class="VALUE_CLASS">
          <span v-if="totals.shipping === null">{{ t('cart.shippingPending') }}</span>
          <span v-else-if="totals.shipping === 0">{{ t('cart.shippingFree') }}</span>
          <Price v-else :amount="money.minor(totals.shipping)" size="sm" class="inline" />
        </dd>
      </div>
      <div class="border-border flex items-baseline justify-between gap-4 border-t pt-3">
        <dt class="text-text text-base font-semibold">{{ t('cart.total') }}</dt>
        <dd class="text-text text-base font-semibold tabular-nums">
          <Price :amount="money.minor(totals.total)" class="inline" />
        </dd>
      </div>
      <template v-if="giftCards.length > 0 && totals.amountDue !== undefined">
        <div v-for="card in giftCards" :key="card.id" :class="ROW_CLASS">
          <dt :class="LABEL_CLASS">{{ card.name }}</dt>
          <dd :class="VALUE_CLASS">
            <Price
              :amount="money.minor(-card.amount)"
              size="sm"
              class="inline"
              :classes="{ current: 'text-success' }"
            />
          </dd>
        </div>
        <div class="text-text flex items-baseline justify-between gap-4 text-base font-semibold">
          <dt>{{ t('cart.amountDue') }}</dt>
          <dd class="tabular-nums">
            <Price :amount="money.minor(totals.amountDue)" class="inline" />
          </dd>
        </div>
      </template>
    </dl>
    <p v-if="cart.notSold.value.length > 0" class="text-muted text-body-sm" data-eldra-not-included>
      {{
        cart.notSold.value.length === 1
          ? t('currency.notIncludedOne')
          : t('currency.notIncludedMany', { count: cart.notSold.value.length })
      }}
    </p>

    <CheckoutButton />

    <p v-if="props.note" class="text-muted text-body-sm text-center">{{ props.note }}</p>

    <div
      v-if="props.showPaymentIcons"
      role="img"
      :aria-label="t('cart.paymentsAccepted')"
      class="text-muted flex flex-wrap items-center justify-center gap-3"
    >
      <EldraIcon v-for="icon in PAYMENT_ICONS" :key="icon" :name="icon" size="lg" />
    </div>
  </aside>
</template>
