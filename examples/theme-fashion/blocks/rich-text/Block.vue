<script setup lang="ts">
/** Text in one column at the right of the page. A part with an address of its own can be linked to. */
import { computed, ref } from 'vue';
import { EditorPlaceholder, Section } from '@eldrajs/ui';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useUiId } from '../../app/composables/useUiId';
import { plainText } from '../../app/utils/plainText';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'rich-text'> }>();
const { data, entryId } = useBlockData(props, 'rich-text');
const { t } = useI18n();
const editing = useEditing();
const headingId = `text-${useUiId()}`;
const anchor = computed(() => plainText(data.value.anchor).replace(/^#/, '') || undefined);
const body = ref<HTMLElement | null>(null);
useRichTextScrollRegions(body, (caption) => caption ?? t('text.table'));
</script>

<template>
  <Section
    v-if="data.heading || data.body"
    :id="anchor"
    spacing="none"
    :labelled-by="data.heading ? headingId : undefined"
    class="text-part"
  >
    <div class="text-body-lg mid:mr-[16.6%] mr-0 ml-auto max-w-152">
      <h2
        v-if="data.heading"
        :id="headingId"
        class="text-h2 word-room mb-3"
        :style="longWord(data.heading)"
      >
        <span>{{ data.heading }}</span>
      </h2>
      <div ref="body">
        <EldraRichText
          v-if="data.body"
          class="prose-eldra"
          :entry-id="entryId"
          field="body"
          :doc="data.body"
          api-id="rich-text"
          :min-heading-level="data.heading ? 3 : 2"
        />
      </div>
    </div>
  </Section>
  <EditorPlaceholder v-else-if="editing" :label="t('text.hintLabel')" :help="t('text.hintHelp')" />
</template>
