<script setup lang="ts">
/** Who the writer is, and whose view an opinion is. */
import { useI18n } from 'vue-i18n';

defineProps<{ authorNote?: string; opinion: boolean }>();
const { t } = useI18n();
</script>

<template>
  <p class="text-muted mt-11">{{ authorNote }} {{ opinion ? t('article.opinionNote') : '' }}</p>
</template>
