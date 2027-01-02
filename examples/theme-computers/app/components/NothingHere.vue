<script setup lang="ts">
/** What a list says when it has nothing in it: one sentence, a way on, and the categories of the menu. */
import { useI18n } from 'vue-i18n';
import { useShopMenu } from '../composables/useShopMenu';
import CategoryTiles from './CategoryTiles.vue';

defineProps<{ text: string }>();
const { t } = useI18n();
const menu = useShopMenu();
</script>

<template>
  <div class="grid grid-cols-1 justify-items-start gap-[22px]">
    <p class="mid:text-xl max-w-[30em] text-lg">{{ text }}</p>
    <slot />
    <nav v-if="menu.length > 0" :aria-label="t('nav.categories')" class="mt-8 w-full">
      <CategoryTiles :tiles="menu" />
    </nav>
  </div>
</template>
