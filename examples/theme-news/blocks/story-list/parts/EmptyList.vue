<script setup lang="ts">
/** A list with no story in it yet. */
import { useI18n } from 'vue-i18n';
import MoreLink from '../../../app/components/news/MoreLink.vue';
import { useCurrentPage } from '../../../app/composables/useCurrentPage';

defineProps<{ allNews: string | null }>();
const { t } = useI18n();
const page = useCurrentPage();
</script>

<template>
  <div class="bg-surface mid:p-14 rounded-lg px-6 py-7">
    <p class="font-heading type-section font-bold">{{ t('list.emptyTitle') }}</p>
    <p class="text-stand mt-3">{{ t('list.emptyText') }}</p>
    <p v-if="allNews && allNews !== page.path" class="mt-4">
      <MoreLink :href="allNews">{{ t('front.allNews') }}</MoreLink>
    </p>
  </div>
</template>
