<script setup lang="ts">
/** Where the chosen version can be had: each shop, and the one an order from the site is sent from. */
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { useShopReads } from '../../../app/composables/useShopReads';
import { stockWord, type PlaceStock } from '../../../app/storefront/shopReads';

/** With one place there is nothing to choose between, and the button to buy already says whether it has any. */
const MIN_PLACES = 2;

const props = defineProps<{ variantId: string }>();
const { t } = useI18n();
const reads = useShopReads();
const places = ref<PlaceStock[]>([]);
onMounted(() =>
  watch(
    () => props.variantId,
    async (variantId) => {
      const [answer] = await reads.stock(variantId === '' ? [] : [variantId]);
      if (props.variantId !== variantId) return;
      const found = answer?.places ?? [];
      places.value = [...found].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
    },
    { immediate: true }
  )
);
</script>

<template>
  <div v-if="places.length >= MIN_PLACES" class="bg-surface grid gap-2.5 rounded-lg px-6 py-5">
    <h2 class="text-xl leading-[1.05] font-bold">{{ t('stock.heading') }}</h2>
    <dl class="grid gap-2" aria-live="polite">
      <div v-for="place in places" :key="place.id" class="flex justify-between gap-4">
        <dt>{{ place.isDefault ? t('stock.online') : place.name }}</dt>
        <dd class="flex items-center gap-2 font-semibold">
          <EldraIcon :name="place.quantity > 0 ? 'check' : 'x'" size="md" />{{
            t(stockWord(place.quantity))
          }}
        </dd>
      </div>
    </dl>
  </div>
</template>
