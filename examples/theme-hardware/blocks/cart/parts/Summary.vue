<script setup lang="ts">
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

const uid = useUiId();
const errorId = `cart-discount-error-${uid}`;

const totals = computed(() => cart.totals.value);
const { discounts, giftCards, showField, applying, refusal, apply, takeOff } = useCartCodes();
const codes = computed(() => [...discounts.value, ...giftCards.value]);
const round = ref(0);
const errors = computed((): Record<string, string> =>
  refusal.value === '' ? {} : { discountCode: refusal.value }
);
async function onApply(values: FormValues): Promise<void> {
  if (await apply(values.discountCode)) round.value += 1;
}

const ROW_CLASS = 'flex items-baseline justify-between gap-4';
const AMOUNT = { current: 'text-base font-normal' };
</script>

<template>
  <aside
    :aria-labelledby="props.headingId"
    class="bg-surface tiny:px-4 tiny:py-5 wide:sticky wide:top-[calc(var(--eldra-header-height,0px)+1.5rem)] grid gap-5 rounded-lg p-7"
  >
    <h2 :id="props.headingId" class="text-2xl leading-tight font-bold">{{ t('cart.summary') }}</h2>

    <dl v-if="totals" class="grid gap-2.5">
      <div :class="ROW_CLASS">
        <dt>{{ props.countLabel }}</dt>
        <dd class="text-right tabular-nums">
          <Price :amount="money.minor(totals.subtotal)" class="inline" :classes="AMOUNT" />
        </dd>
      </div>
      <div
        v-for="code in discounts.filter(({ amount }) => amount > 0)"
        :key="code.id"
        :class="ROW_CLASS"
      >
        <dt>{{ t('cart.discount', { code: code.code }) }}</dt>
        <dd class="text-right tabular-nums">
          <Price
            :amount="money.minor(-code.amount)"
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
      <template v-if="totals.amountDue !== undefined">
        <div v-for="card in giftCards" :key="card.id" :class="ROW_CLASS">
          <dt>{{ card.name }}</dt>
          <dd class="text-right tabular-nums">
            <Price
              :amount="money.minor(-card.amount)"
              class="inline"
              :classes="{ current: 'text-success text-base font-normal' }"
            />
          </dd>
        </div>
        <div :class="ROW_CLASS" class="font-bold">
          <dt>{{ t('cart.amountDue') }}</dt>
          <dd class="text-right tabular-nums">
            <Price
              :amount="money.minor(totals.amountDue)"
              class="inline"
              :classes="{ current: 'text-price text-[1.75rem] leading-none' }"
            />
          </dd>
        </div>
      </template>
    </dl>
    <template v-if="props.showDiscount">
      <div
        v-if="codes.length > 0"
        role="status"
        class="text-body-sm flex flex-wrap items-center gap-x-2 gap-y-2"
      >
        <span class="text-success flex items-center gap-1 font-semibold">
          <EldraIcon name="circle-check" size="sm" class="shrink-0" />
          {{ t('cart.applied') }}
        </span>
        <Chip
          v-for="code in codes"
          :key="code.id"
          size="sm"
          removable
          :label="code.name"
          :messages="{ removeTag: () => code.removeLabel }"
          @remove="() => void takeOff(code.id)"
        />
        <template v-for="code in codes" :key="code.id">
          <span v-if="code.amount === 0" class="text-muted basis-full">{{
            t('cart.codeChangesNothing', { code: code.name })
          }}</span>
        </template>
      </div>

      <Form
        v-if="showField"
        :key="round"
        layout="inline"
        class="[&_div:has(>label)]:basis-32"
        :aria-label="t('cart.discountCode')"
        :submitting="applying"
        :summary="false"
        :api-errors="errors"
        @submit="onApply"
      >
        <FieldWrapper :label="t('cart.discountCode')" class="min-w-0 flex-1 basis-32">
          <FieldInput
            name="discountCode"
            autocomplete="off"
            :described-by="refusal !== '' ? errorId : undefined"
            :classes="{ control: 'uppercase' }"
            @update:model-value="refusal = ''"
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
