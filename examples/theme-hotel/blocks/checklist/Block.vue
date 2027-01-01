<script setup lang="ts">
/** A heading beside a plain list in two columns: what every room has. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'checklist'> }>();
const { data } = useBlockData(props, 'checklist');
const { t } = useI18n();
const editing = useEditing();
const headingId = `checklist-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const items = computed(() => (data.value.items ?? []).filter((item) => authorText(item) !== ''));
</script>

<template>
  <Section
    v-if="items.length > 0 || editing"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container width="wide" class="@mid:grid @mid:grid-cols-3 @mid:pt-30 gap-2 pt-18">
      <h2 v-if="heading" :id="headingId" class="@mid:text-[2.5rem] text-[2rem]">{{ heading }}</h2>
      <EditorPlaceholder v-else inline :label="t('editor.heading')" />
      <EditorPlaceholder
        v-if="items.length === 0"
        inline
        class="@mid:col-span-2"
        :label="t('editor.items')"
      />
      <ul v-else class="@mid:col-span-2 @mid:mt-0 @mid:columns-2 @mid:gap-x-2 mt-4">
        <li
          v-for="(item, index) in items"
          :key="index"
          class="border-border break-inside-avoid border-t py-3"
        >
          {{ item }}
        </li>
      </ul>
    </Container>
  </Section>
</template>
