<script setup lang="ts">
/** The question at the end of a page, and the way to the form. It runs into the footer. */
import { computed } from 'vue';
import { Button, Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'ask'> }>();
const { data } = useBlockData(props, 'ask');
const { t } = useI18n();
const editing = useEditing();
const authorLink = useAuthorLink();
const headingId = `ask-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const text = computed(() => authorText(data.value.text));
const button = computed(() => authorLink(data.value.button, data.value.buttonLabel));
</script>

<template>
  <Section
    v-if="heading || editing"
    data-hotel-ask
    background="surface"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
    class="mt-18 min-[43.8125rem]:mt-30"
  >
    <Container width="wide" class="@mid:pt-24 pt-16 text-center">
      <h2
        v-if="heading"
        :id="headingId"
        class="ask-heading @big:text-[clamp(2.5rem,6cqw,4.5rem)] text-[2.5rem]"
      >
        {{ heading }}
      </h2>
      <EditorPlaceholder v-else inline :label="t('editor.heading')" />
      <p v-if="text" class="mt-4 text-[1.3125rem]">{{ text }}</p>
      <Button
        v-if="button"
        v-bind="button.to"
        variant="primary"
        size="lg"
        class="button-fits @mid:w-auto mt-6 w-full hover:underline hover:underline-offset-4"
        >{{ button.label }}</Button
      >
    </Container>
  </Section>
</template>
