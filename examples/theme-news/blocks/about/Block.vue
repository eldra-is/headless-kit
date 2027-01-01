<script setup lang="ts">
/** A heading, and a short text beside it. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'about'> }>();
const { data, entryId } = useBlockData(props, 'about');
const { t } = useI18n();
const editing = useEditing();
const headingId = `about-${useUiId()}`;
const heading = computed(() => authorText(data.value.heading));
const hasText = computed(() => (data.value.text?.content ?? []).length > 0);
</script>

<template>
  <Section
    v-if="heading || hasText || editing"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container
      width="wide"
      class="mid:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] mid:gap-x-6 mid:pb-28 grid grid-cols-1 gap-4 pb-18"
    >
      <h2 v-if="heading" :id="headingId" class="type-section">{{ heading }}</h2>
      <!-- Under the heading beside it, so a heading in the text is an h3. -->
      <EldraRichText
        v-if="hasText"
        class="prose-eldra max-w-[34em]"
        :entry-id="entryId"
        field="text"
        :doc="data.text"
        api-id="about"
        :min-heading-level="3"
      />
      <EditorPlaceholder v-else-if="editing" :label="t('article.bodyHint')" />
    </Container>
  </Section>
</template>
