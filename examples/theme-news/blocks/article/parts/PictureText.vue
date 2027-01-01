<script setup lang="ts">
/** What is in the picture of an article, and who took it. */
import { useI18n } from 'vue-i18n';

defineProps<{ caption: string; credit: string }>();
const { t } = useI18n();
</script>

<template>
  <p v-if="caption || credit" class="text-muted">
    {{ caption }} {{ credit ? t('article.photo', { name: credit }) : '' }}
  </p>
</template>
