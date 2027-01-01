<script setup lang="ts">
/** "From 34.900 kr. per night": the price is the merchant's own text, the words around it the theme's. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { authorText } from '../utils/authorText';

const props = defineProps<{ price?: string }>();
const { t } = useI18n();
const price = computed(() => authorText(props.price));
</script>

<template>
  <p v-if="price">
    {{ t('room.from') }} <span>{{ price }}</span> {{ t('room.night') }}
  </p>
</template>
