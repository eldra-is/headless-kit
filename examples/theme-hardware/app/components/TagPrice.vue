<script setup lang="ts">
/** The price on a tag. An offer says what it was before in words only a screen reader reads: there is no
 *  room for two prices. A product that is not sold in the shopper's currency says so instead. */
import { Price } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useSoldIn } from '../composables/useSoldIn';
import { useStorefront } from '../composables/useStorefront';
import type { ProductCardEntry } from '../storefront/toProductCard';

const props = defineProps<{ entry: ProductCardEntry; current: string }>();
const { t } = useI18n();
const { currency } = useStorefront();
const notSoldText = (code: string): string => t('currency.notSoldIn', { currency: code });
const { marked, soldMarks, notSoldMarks } = useSoldIn(
  () => props.entry.product.liveId,
  notSoldText
);
</script>

<template>
  <span class="block">
    <span
      v-if="marked || entry.product.notSoldIn"
      v-bind="notSoldMarks"
      :hidden="!entry.product.notSoldIn"
      class="block text-sm"
      >{{ notSoldText(entry.product.notSoldIn ?? currency.active.value ?? '') }}</span
    >
    <span
      v-if="marked || !entry.product.notSoldIn"
      v-bind="soldMarks"
      :hidden="Boolean(entry.product.notSoldIn)"
      class="block"
    >
      <Price
        :amount="entry.product.price.amount"
        :compare-at="entry.product.price.compareAt"
        :list-price="entry.product.price.listPrice"
        :from="entry.product.price.from"
        :currency="entry.currency"
        :revalidating="entry.revalidating"
        :announce="false"
        :live-id="entry.product.liveId"
        :classes="{ current, compareAt: 'sr-only' }"
      />
    </span>
  </span>
</template>
