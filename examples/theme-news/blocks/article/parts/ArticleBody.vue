<script setup lang="ts">
/**
 * The text of an article. `EldraRichText` draws it while it is edited in Studio, where every node must
 * stay as the editor knows it; a visitor gets captions under pictures and names under quotes.
 */
import { computed, ref } from 'vue';
import { safeHref } from '@eldrajs/theme-core';
import { buildRichTextTree, EldraRichText, useEldraPrices } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useEditing } from '../../../app/composables/useEditing';
import { useRichTextScrollRegions } from '../../../app/composables/useRichTextScrollRegions';
import { drawArticle } from './richText';

const props = defineProps<{ doc: unknown; entryId: string }>();
const { t } = useI18n();
const editing = useEditing();
const resolvePrice = useEldraPrices();
const root = ref<HTMLElement | null>(null);
useRichTextScrollRegions(root, (caption) => caption ?? t('richTextBlock.richTextTableLabel'));

const tree = computed(() =>
  buildRichTextTree(props.doc, {
    safeHref,
    minHeadingLevel: 2,
    resolvePrice: resolvePrice ?? undefined,
  })
);
const Text = () => drawArticle(tree.value);
</script>

<template>
  <div ref="root">
    <EldraRichText
      v-if="editing"
      class="prose-eldra"
      :entry-id="entryId"
      field="body"
      :doc="doc"
      api-id="article"
      :min-heading-level="2"
    />
    <div
      v-else
      class="prose-eldra"
      data-eldra-rich-text=""
      data-eldra-field="body"
      :data-eldra-entry="entryId"
    >
      <Text />
    </div>
  </div>
</template>
