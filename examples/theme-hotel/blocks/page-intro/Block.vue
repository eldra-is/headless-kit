<script setup lang="ts">
/** The title of a page without an opening picture, on the same ground as the header. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'page-intro'> }>();
const { data } = useBlockData(props, 'page-intro');
const { t } = useI18n();
const editing = useEditing();
const headingId = `page-intro-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const text = computed(() => authorText(data.value.text));
</script>

<template>
  <Section
    v-if="heading || editing"
    background="surface"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
    class="page-intro"
  >
    <Container width="wide" class="@mid:pt-10 @mid:pb-15 pt-6 pb-10">
      <h1 v-if="heading" :id="headingId" :style="longWord(heading)" class="text-h1">
        {{ heading }}
      </h1>
      <EditorPlaceholder v-else inline :label="t('editor.heading')" />
      <p v-if="text" class="text-body-lg @mid:mt-4 mt-3 max-w-[34rem] text-balance">{{ text }}</p>
    </Container>
  </Section>
</template>
