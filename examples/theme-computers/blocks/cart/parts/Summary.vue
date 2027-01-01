<script setup lang="ts">
/** What the cart comes to, with one field for a code, and the way to pay. */
import { computed, nextTick, ref } from 'vue';
import { Button, FieldWrapper, Price } from '@eldrajs/ui';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useI18n } from 'vue-i18n';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../../app/composables/useStorefrontFeedback';
import { useMoney } from '../../../app/storefront/money';
import CheckoutButton from './CheckoutButton.vue';

const FIELD = 'discountCode';

defineProps<{ headingId: string; showCode: boolean; note: string }>();
const { t } = useI18n();
const money = useMoney();
const { cart, commerce } = useStorefront();
const feedback = useStorefrontFeedback();

const totals = computed(() => cart.totals.value);
const discount = computed(() => totals.value?.discount ?? null);
const withVat = computed(() => commerce?.taxInclusivePricing === true);

/** The field and the code take each other's place, so the focus goes along. */
const root = ref<HTMLElement | null>(null);
async function focusOn(selector: string): Promise<void> {
  await nextTick();
  root.value?.querySelector<HTMLElement>(selector)?.focus();
}
const applying = ref(false);
/** The form is drawn again, empty, once a code has been taken. */
const round = ref(0);
const refusal = ref('');
const errors = computed((): Record<string, string> =>
  refusal.value === '' ? {} : { [FIELD]: refusal.value }
);
async function use(values: FormValues): Promise<void> {
  const code = String(values[FIELD] ?? '')
    .trim()
    .toUpperCase();
  if (applying.value || code === '') return;
  applying.value = true;
  const answer = await cart.applyDiscount(code);
  applying.value = false;
  if (answer.ok) {
    round.value += 1;
    refusal.value = '';
    await focusOn('[data-take-off]');
    return;
  }
  const WHY: Partial<Record<NonNullable<typeof answer.reason>, string>> = {
    unsupported: t('cart.applyUnsupported'),
    failed: t('cart.applyFailed'),
    customerPrices: t('cart.codeNotWithYourPrices'),
  };
  refusal.value = WHY[answer.reason ?? 'invalid'] ?? t('cart.invalidCode', { code });
}
async function takeOff(): Promise<void> {
  if (discount.value === null) return;
  const failure = await cart.removeDiscount(discount.value.code);
  if (failure !== null) feedback.report(failure, { id: 'cart-discount' });
  else await focusOn(`input[name=${FIELD}]`);
}

const ROW = 'flex items-baseline justify-between gap-4';
const ROW_PRICE = { current: 'font-body text-base font-semibold text-text' };
</script>

<template>
  <section
    ref="root"
    :aria-labelledby="headingId"
    class="bg-surface mid:p-8 grid gap-[18px] rounded-xl px-5 py-6"
  >
    <h2 :id="headingId" class="text-[1.75rem] leading-[1.05] font-bold">{{ t('cart.total') }}</h2>

    <Form
      v-if="showCode && !discount"
      :key="round"
      :aria-label="t('cart.discountCode')"
      :submitting="applying"
      :summary="false"
      :api-errors="errors"
      :classes="{
        fields: 'grid grid-cols-[minmax(0,1fr)_auto] tiny:grid-cols-1 items-start gap-2',
      }"
      @submit="use"
    >
      <FieldWrapper
        :label="t('cart.discountCode')"
        :error="refusal || undefined"
        class="min-w-0"
        :classes="{ label: 'font-semibold' }"
      >
        <FieldInput
          :name="FIELD"
          autocomplete="off"
          :classes="{ control: 'rounded-full px-5 uppercase bg-background' }"
          @update:model-value="refusal = ''"
        />
      </FieldWrapper>
      <Button type="submit" variant="outline" class="tiny:mt-0 mt-[30px] px-7 font-bold">{{
        t('cart.apply')
      }}</Button>
    </Form>

    <dl v-if="totals" class="grid gap-2.5">
      <div :class="ROW">
        <dt>{{ t('nav.products') }}</dt>
        <dd><Price :amount="money.minor(totals.subtotal)" :classes="ROW_PRICE" /></dd>
      </div>
      <div v-if="discount" :class="ROW">
        <dt>
          {{ t('cart.discount', { code: discount.code }) }}
          <Button
            type="button"
            variant="link"
            size="sm"
            data-take-off
            class="text-text h-auto min-h-6 p-0 text-[0.9375rem] font-normal"
            @click="takeOff"
            >{{ t('cart.remove') }}<span class="sr-only">: {{ discount.code }}</span></Button
          >
        </dt>
        <dd><Price :amount="money.minor(-discount.amount)" :classes="ROW_PRICE" /></dd>
      </div>
      <div :class="ROW">
        <dt>{{ t('cart.shipping') }}</dt>
        <dd class="text-right font-semibold">
          <template v-if="totals.shipping === null">{{ t('cart.shippingPending') }}</template>
          <template v-else-if="totals.shipping === 0">{{ t('cart.shippingFree') }}</template>
          <Price v-else :amount="money.minor(totals.shipping)" :classes="ROW_PRICE" />
        </dd>
      </div>
    </dl>
    <p v-if="cart.notSold.value.length > 0" class="text-muted text-[0.9375rem]">
      {{
        cart.notSold.value.length === 1
          ? t('currency.notIncludedOne')
          : t('currency.notIncludedMany', { count: cart.notSold.value.length })
      }}
    </p>
    <p
      v-if="totals"
      class="flex flex-wrap items-baseline justify-between gap-x-4"
      aria-live="polite"
    >
      <span>{{ withVat ? t('cart.withVat') : t('cart.total') }}</span>
      <Price
        :amount="money.minor(totals.total)"
        :classes="{ current: 'text-amount text-text text-[2rem]' }"
      />
    </p>
    <CheckoutButton />
    <p v-if="note" class="text-muted text-[0.9375rem]">{{ note }}</p>
  </section>
</template>
