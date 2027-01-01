<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import {
  Button,
  Chip,
  FieldWrapper,
  MESSAGES_KEY,
  Price,
  provideEldraUiMessages,
} from '@eldrajs/ui';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../../app/composables/useStorefrontFeedback';
import { useI18n } from 'vue-i18n';
import { useUiId } from '../../../app/composables/useUiId';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { useMoney } from '../../../app/storefront/money';
import CheckoutButton from './CheckoutButton.vue';

const props = withDefaults(
  defineProps<{
    headingId: string;
    showDiscount?: boolean;
    countLabel: string;
    note?: string;
  }>(),
  { showDiscount: true, note: '' }
);

const { t } = useI18n();
const money = useMoney();
const { cart, commerce } = useStorefront();
const taxIncluded = commerce?.taxInclusivePricing === true;
const feedback = useStorefrontFeedback();

const inheritedUiMessages = inject(MESSAGES_KEY, undefined);
provideEldraUiMessages({
  ...inheritedUiMessages,
  removeTag: (label: string) => t('cart.removeCode', { code: label }),
});

const uid = useUiId();
const errorId = `cart-discount-error-${uid}`;

const totals = computed(() => cart.totals.value);
const discount = computed(() => totals.value?.discount ?? null);

const applying = ref(false);
const round = ref(0);

type DiscountRefusal =
  | { reason: 'invalid'; code: string }
  | { reason: 'failed' | 'unsupported' | 'customerPrices' };

const refusal = ref<DiscountRefusal | null>(null);
const codeRefusal = computed((): Record<string, string> =>
  refusal.value?.reason === 'invalid' ? { discountCode: refusalMessage.value } : {}
);

const refusalMessage = computed(() => {
  const current = refusal.value;
  if (current === null) return '';
  if (current.reason === 'invalid') return t('cart.invalidCode', { code: current.code });
  if (current.reason === 'customerPrices') return t('cart.codeNotWithYourPrices');
  return current.reason === 'unsupported' ? t('cart.applyUnsupported') : t('cart.applyFailed');
});

async function onApply(values: FormValues): Promise<void> {
  if (applying.value) return;
  const entered = String(values.discountCode ?? '')
    .trim()
    .toUpperCase();
  if (entered === '') return;
  applying.value = true;
  try {
    const ack = await cart.applyDiscount(entered);
    if (ack.ok) {
      round.value += 1;
      refusal.value = null;
    } else if (
      ack.reason === 'unsupported' ||
      ack.reason === 'failed' ||
      ack.reason === 'customerPrices'
    ) {
      refusal.value = { reason: ack.reason };
    } else {
      refusal.value = { reason: 'invalid', code: entered };
    }
  } finally {
    applying.value = false;
  }
}

async function onRemoveCode(): Promise<void> {
  const applied = discount.value?.code;
  if (applied === undefined) return;
  const failure = await cart.removeDiscount(applied);
  if (failure !== null) feedback.report(failure, { id: 'cart-discount' });
}

const ROW_CLASS = 'flex items-baseline justify-between gap-4';
const AMOUNT = { current: 'text-base font-normal' };
</script>

<template>
  <aside
    :aria-labelledby="props.headingId"
    class="bg-surface tiny:px-4 tiny:py-5 wide:sticky wide:top-6 grid gap-5 rounded-lg p-7"
  >
    <h2 :id="props.headingId" class="text-2xl leading-tight font-bold">{{ t('cart.summary') }}</h2>

    <dl v-if="totals" class="grid gap-2.5">
      <div :class="ROW_CLASS">
        <dt>{{ props.countLabel }}</dt>
        <dd class="text-right tabular-nums">
          <Price :amount="money.minor(totals.subtotal)" class="inline" :classes="AMOUNT" />
        </dd>
      </div>
      <div v-if="discount" :class="ROW_CLASS">
        <dt>{{ t('cart.discount', { code: discount.code }) }}</dt>
        <dd class="text-right tabular-nums">
          <Price
            :amount="money.minor(-discount.amount)"
            class="inline"
            :classes="{ current: 'text-success text-base font-normal' }"
          />
        </dd>
      </div>
      <div :class="ROW_CLASS">
        <dt>{{ t('cart.shipping') }}</dt>
        <dd class="text-right tabular-nums">
          <span v-if="totals.shipping === null">{{ t('cart.shippingPending') }}</span>
          <span v-else-if="totals.shipping === 0">{{ t('cart.shippingFree') }}</span>
          <Price v-else :amount="money.minor(totals.shipping)" class="inline" :classes="AMOUNT" />
        </dd>
      </div>
      <div class="border-border mt-1 flex items-baseline justify-between gap-4 border-t pt-3.5">
        <dt class="font-bold">{{ t('cart.total') }}</dt>
        <dd class="text-right tabular-nums">
          <Price
            :amount="money.minor(totals.total)"
            class="inline"
            :classes="{ current: 'text-price text-[1.75rem] leading-none' }"
          />
        </dd>
      </div>
    </dl>
    <template v-if="props.showDiscount">
      <div
        v-if="discount"
        role="status"
        class="text-body-sm flex flex-wrap items-center gap-x-2 gap-y-2"
      >
        <span class="text-success flex items-center gap-1 font-semibold">
          <EldraIcon name="circle-check" size="sm" class="shrink-0" />
          {{ t('cart.applied') }}
        </span>
        <Chip size="sm" removable :label="discount.code" @remove="() => void onRemoveCode()" />
      </div>

      <Form
        v-else
        :key="round"
        layout="inline"
        class="[&_div:has(>label)]:basis-32"
        :aria-label="t('cart.discountCode')"
        :submitting="applying"
        :summary="false"
        :api-errors="codeRefusal"
        @submit="onApply"
      >
        <FieldWrapper :label="t('cart.discountCode')" class="min-w-0 flex-1 basis-32">
          <FieldInput
            name="discountCode"
            autocomplete="off"
            :described-by="refusal !== null ? errorId : undefined"
            :classes="{ control: 'uppercase' }"
            @update:model-value="refusal = null"
          />
        </FieldWrapper>
        <p
          v-if="refusal !== null"
          :id="errorId"
          role="alert"
          class="text-field-note text-danger flex basis-full items-start gap-1.5 font-medium"
        >
          <EldraIcon name="alert-circle" size="sm" class="shrink-0" />
          <span>{{ refusalMessage }}</span>
        </p>
        <template #actions>
          <Button type="submit" variant="outline" class="border-text">{{ t('cart.apply') }}</Button>
        </template>
      </Form>
    </template>

    <p v-if="cart.notSold.value.length > 0" class="text-muted text-body-sm" data-eldra-not-included>
      {{
        cart.notSold.value.length === 1
          ? t('currency.notIncludedOne')
          : t('currency.notIncludedMany', { count: cart.notSold.value.length })
      }}
    </p>

    <CheckoutButton />
    <p v-if="taxIncluded" class="text-muted -mt-1.5 text-[0.9375rem]">{{ t('cart.vat') }}</p>

    <p v-if="props.note" class="text-muted text-body-sm text-center">{{ props.note }}</p>
  </aside>
</template>
