<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { useShopStock } from '../../../app/composables/useShopStock';

const props = defineProps<{ variantId: string }>();
const { t } = useI18n();
const shops = useShopStock(() => props.variantId);
</script>

<template>
  <div v-if="shops.length > 0" class="bg-surface-strong rounded-lg px-6 pt-[22px] pb-5">
    <h2 class="text-xl leading-[1.05] font-bold">{{ t('product.stores') }}</h2>
    <ul class="mt-2">
      <li
        v-for="shop in shops"
        :key="shop.name"
        class="flex min-h-9 items-center justify-between gap-3"
      >
        <span>{{ shop.name }}</span>
        <span v-if="shop.quantity > 0" class="inline-flex items-center gap-2 font-bold"
          ><EldraIcon name="check" size="md" />{{
            t('product.storeCount', { count: shop.quantity })
          }}</span
        >
        <span v-else class="font-bold">{{ t('product.storeNone') }}</span>
      </li>
    </ul>
  </div>
</template>
