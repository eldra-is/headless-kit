<script setup lang="ts">
/** A heading and a formatted text, for what is not an article: a policy, a notice, the rules. */
import { computed, ref } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'rich-text'> }>();
const { data, entryId } = useBlockData(props, 'rich-text');
const editing = useEditing();
const { t } = useI18n();
const headingId = `rich-text-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const isPageTitle = computed(() => data.value.level === 'page-title');
const hasBody = computed(() => (data.value.body?.content ?? []).length > 0);
const visible = computed(() => heading.value !== '' || hasBody.value || editing.value);

const root = ref<HTMLElement | null>(null);
useRichTextScrollRegions(root, (caption) => caption ?? t('richTextBlock.richTextTableLabel'));
</script>

<template>
  <Section v-if="visible" spacing="none" :labelled-by="heading ? headingId : undefined">
    <Container width="narrow" class="mid:pb-28 pb-18">
      <div ref="root" class="mid:gap-8 flex flex-col gap-5">
        <component
          :is="isPageTitle ? 'h1' : 'h2'"
          v-if="heading"
          :id="headingId"
          :class="isPageTitle ? 'type-title mid:pt-9 pt-5' : 'type-section'"
        >
          {{ heading }}
        </component>
        <EditorPlaceholder
          v-else-if="editing"
          inline
          :label="t('richTextBlock.headingHintLabel')"
          :help="t('richTextBlock.headingHintHelp')"
        />
        <EldraRichText
          v-if="hasBody"
          class="prose-eldra"
          :entry-id="entryId"
          field="body"
          :doc="data.body"
          api-id="rich-text"
          :min-heading-level="isPageTitle ? 2 : 3"
        />
      </div>
    </Container>
  </Section>
</template>
