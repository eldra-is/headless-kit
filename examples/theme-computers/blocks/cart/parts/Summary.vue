<script setup lang="ts">
/** What the cart comes to, with one field for a code, and the way to pay. */
import { computed, nextTick, ref } from 'vue';
import { Button, FieldWrapper, Price } from '@eldrajs/ui';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useI18n } from 'vue-i18n';
import { useCartCodes } from '../../../app/composables/useCartCodes';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useMoney } from '../../../app/storefront/money';
import CheckoutButton from './CheckoutButton.vue';

const FIELD = 'discountCode';

defineProps<{ headingId: string; showCode: boolean; note: string }>();
const { t } = useI18n();
const money = useMoney();
const { cart, commerce } = useStorefront();

const totals = computed(() => cart.totals.value);
const withVat = computed(() => commerce?.taxInclusivePricing === true);

const { discounts, giftCards, showField, applying, refusal, apply, takeOff } = useCartCodes();
/** The button of a code goes with it, and so does the field an older platform takes away. */
const root = ref<HTMLElement | null>(null);
async function focusOn(...selectors: string[]): Promise<void> {
  await nextTick();
  for (const selector of selectors) {
    const found = root.value?.querySelector<HTMLElement>(selector);
    if (found) return found.focus();
  }
}
const FIELD_BOX = `input[name=${FIELD}]`;
/** The form is drawn again, empty, once a code has been taken. */
const round = ref(0);
const errors = computed((): Record<string, string> =>
  refusal.value === '' ? {} : { [FIELD]: refusal.value }
);
async function use(values: FormValues): Promise<void> {
  if (!(await apply(values[FIELD]))) return;
  round.value += 1;
  await focusOn(FIELD_BOX, '[data-take-off]');
}
async function remove(id: string): Promise<void> {
  if (await takeOff(id)) await focusOn(FIELD_BOX);
}

const ROW = 'flex items-baseline justify-between gap-4';
const TAKE_OFF = 'text-text h-auto min-h-6 p-0 text-[0.9375rem] font-normal';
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
      v-if="showCode && showField"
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
      <div v-for="code in discounts" :key="code.id" :class="ROW">
        <dt>
          {{ t('cart.discount', { code: code.code }) }}
          <Button
            type="button"
            variant="link"
            size="sm"
            data-take-off
            :class="TAKE_OFF"
            @click="remove(code.id)"
            ><span aria-hidden="true">{{ t('cart.remove') }}</span
            ><span class="sr-only">{{ code.removeLabel }}</span></Button
          >
          <span v-if="code.amount === 0" class="text-muted block text-[0.9375rem]">{{
            t('cart.codeChangesNothing', { code: code.name })
          }}</span>
        </dt>
        <dd v-if="code.amount > 0">
          <Price :amount="money.minor(-code.amount)" :classes="ROW_PRICE" />
        </dd>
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
    <div
      v-if="totals"
      class="flex flex-wrap items-baseline justify-between gap-x-4"
      aria-live="polite"
    >
      <span>{{ withVat ? t('cart.withVat') : t('cart.total') }}</span>
      <Price
        :amount="money.minor(totals.total)"
        :classes="{ current: 'cart-total text-amount text-text text-[2rem]' }"
      />
    </div>
    <dl v-if="totals && giftCards.length > 0" class="border-border grid gap-2.5 border-t pt-[18px]">
      <div v-for="card in giftCards" :key="card.id" :class="ROW">
        <dt>
          {{ card.name }}
          <Button
            type="button"
            variant="link"
            size="sm"
            data-take-off
            :class="TAKE_OFF"
            @click="remove(card.id)"
            ><span aria-hidden="true">{{ t('cart.remove') }}</span
            ><span class="sr-only">{{ card.removeLabel }}</span></Button
          >
          <span v-if="card.amount === 0" class="text-muted block text-[0.9375rem]">{{
            t('cart.codeChangesNothing', { code: card.name })
          }}</span>
        </dt>
        <dd v-if="card.amount > 0">
          <Price :amount="money.minor(-card.amount)" :classes="ROW_PRICE" />
        </dd>
      </div>
      <div v-if="totals.amountDue !== undefined" :class="ROW" class="font-semibold">
        <dt>{{ t('cart.amountDue') }}</dt>
        <dd>
          <Price
            :amount="money.minor(totals.amountDue)"
            :classes="{ current: 'text-amount text-text text-2xl' }"
          />
        </dd>
      </div>
    </dl>
    <CheckoutButton />
    <p v-if="note" class="text-muted text-[0.9375rem]">{{ note }}</p>
  </section>
</template>
