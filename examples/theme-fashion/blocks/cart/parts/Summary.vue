<script setup lang="ts">
/** What the cart comes to on the colour of the theme, with one field for a code, and the way to pay. */
import { computed, nextTick, ref } from 'vue';
import { Button, FieldWrapper, Price } from '@eldrajs/ui';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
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

const ROW = 'flex flex-wrap justify-between gap-x-4 py-1';
const ROW_PRICE = { current: 'text-body font-normal text-inherit!' };
</script>

<template>
  <section
    ref="root"
    :aria-labelledby="headingId"
    data-section="accent"
    class="panel mid:p-10 px-4 py-8"
  >
    <div class="wide:sticky wide:top-28">
      <h2 :id="headingId" class="text-panel">{{ t('cart.total') }}</h2>

      <Form
        v-if="showCode && !discount"
        :key="round"
        :aria-label="t('cart.discountCode')"
        :submitting="applying"
        :summary="false"
        :api-errors="errors"
        class="wide:mt-24 mt-10"
        @submit="use"
      >
        <div>
          <div class="on-line flex items-end">
            <FieldWrapper
              :label="t('cart.discountCode')"
              :error="refusal || undefined"
              class="min-w-0 flex-1"
              :classes="{ label: 'font-normal text-inherit', error: 'sr-only' }"
            >
              <FieldInput
                :name="FIELD"
                autocomplete="off"
                :classes="{
                  control: 'h-12 uppercase',
                }"
                @update:model-value="refusal = ''"
              />
            </FieldWrapper>
            <Button type="submit" variant="ghost" class="underline-hover px-1">{{
              t('cart.apply')
            }}</Button>
          </div>
          <p v-if="refusal" aria-hidden="true" class="mt-2 flex items-start gap-1.5">
            <EldraIcon name="alert-circle" size="sm" class="mt-0.5 shrink-0" />{{ refusal }}
          </p>
        </div>
      </Form>

      <dl v-if="totals" class="mt-8">
        <div :class="ROW">
          <dt>{{ t('cart.products') }}</dt>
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
              class="ml-2 h-auto min-h-6 p-0 font-normal"
              @click="takeOff"
              >{{ t('cart.remove') }}<span class="sr-only">: {{ discount.code }}</span></Button
            >
          </dt>
          <dd><Price :amount="money.minor(-discount.amount)" :classes="ROW_PRICE" /></dd>
        </div>
        <div :class="ROW">
          <dt>{{ t('cart.shipping') }}</dt>
          <dd>
            <template v-if="totals.shipping === null">{{ t('cart.shippingPending') }}</template>
            <template v-else-if="totals.shipping === 0">{{ t('cart.shippingFree') }}</template>
            <Price v-else :amount="money.minor(totals.shipping)" :classes="ROW_PRICE" />
          </dd>
        </div>
      </dl>
      <p v-if="cart.notSold.value.length > 0" class="mt-2">
        {{
          cart.notSold.value.length === 1
            ? t('currency.notIncludedOne')
            : t('currency.notIncludedMany', { count: cart.notSold.value.length })
        }}
      </p>
      <p
        v-if="totals"
        class="text-h2 flex flex-wrap justify-between gap-x-4 pt-4 pb-6"
        aria-live="polite"
      >
        <span>{{ withVat ? t('cart.withVat') : t('cart.total') }}</span>
        <Price
          :amount="money.minor(totals.total)"
          :classes="{ current: 'text-h2 font-normal text-inherit!' }"
        />
      </p>
      <CheckoutButton on-panel />
      <p v-if="note" class="mt-4">{{ note }}</p>
    </div>
  </section>
</template>
