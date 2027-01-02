<script setup lang="ts">
/** What the cart comes to on the colour of the theme, with one field for a code, and the way to pay. */
import { computed, nextTick, ref } from 'vue';
import { Button, FieldWrapper, Price } from '@eldrajs/ui';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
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

const ROW = 'flex flex-wrap justify-between gap-x-4 py-1';
const TAKE_OFF = 'ml-2 h-auto min-h-6 p-0 font-normal';
const ROW_PRICE = { current: 'text-body font-normal text-inherit!' };
</script>

<template>
  <section
    ref="root"
    :aria-labelledby="headingId"
    data-section="accent"
    class="cart-sum panel mid:p-10 px-[var(--gut)] py-8"
  >
    <div class="wide:sticky wide:top-[calc(var(--eldra-header-height,0px)+1.5rem)]">
      <h2 :id="headingId" class="text-panel">{{ t('cart.total') }}</h2>

      <Form
        v-if="showCode && showField"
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
            <span v-if="code.amount === 0" class="block">{{
              t('cart.codeChangesNothing', { code: code.name })
            }}</span>
          </dt>
          <dd v-if="code.amount > 0">
            <Price :amount="money.minor(-code.amount)" :classes="ROW_PRICE" />
          </dd>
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
      <div
        v-if="totals"
        class="text-h2 flex flex-wrap justify-between gap-x-4 pt-4 pb-6"
        aria-live="polite"
      >
        <span>{{ withVat ? t('cart.withVat') : t('cart.total') }}</span>
        <Price
          :amount="money.minor(totals.total)"
          :classes="{ current: 'text-h2 font-normal text-inherit!' }"
        />
      </div>
      <dl v-if="totals && giftCards.length > 0" class="-mt-2 pb-6">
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
            <span v-if="card.amount === 0" class="block">{{
              t('cart.codeChangesNothing', { code: card.name })
            }}</span>
          </dt>
          <dd v-if="card.amount > 0">
            <Price :amount="money.minor(-card.amount)" :classes="ROW_PRICE" />
          </dd>
        </div>
        <div
          v-if="totals.amountDue !== undefined"
          class="text-h2 flex flex-wrap justify-between gap-x-4 pt-4"
        >
          <dt>{{ t('cart.amountDue') }}</dt>
          <dd>
            <Price
              :amount="money.minor(totals.amountDue)"
              :classes="{ current: 'text-h2 font-normal text-inherit!' }"
            />
          </dd>
        </div>
      </dl>
      <CheckoutButton on-panel />
      <p v-if="note" class="mt-4">{{ note }}</p>
    </div>
  </section>
</template>
