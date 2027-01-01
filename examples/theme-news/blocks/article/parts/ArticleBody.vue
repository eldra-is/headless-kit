<script setup lang="ts">
/** The text of an article, with captions under its pictures and names under its quotes. */
import { ref } from 'vue';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useRichTextScrollRegions } from '../../../app/composables/useRichTextScrollRegions';

defineProps<{ doc: unknown; entryId: string }>();
const { t } = useI18n();
const root = ref<HTMLElement | null>(null);
useRichTextScrollRegions(root, (caption) => caption ?? t('richTextBlock.richTextTableLabel'));
</script>

<template>
  <div ref="root">
    <EldraRichText
      class="prose-eldra"
      :entry-id="entryId"
      field="body"
      :doc="doc"
      api-id="article"
      :min-heading-level="2"
    />
  </div>
</template>
