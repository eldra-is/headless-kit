<script setup lang="ts">
/** The first thing on a page: a picture over the whole width and, under it, the name and a sentence. */
import { computed } from 'vue';
import { Button, Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';
import { sameButtonCss } from '../../app/utils/sameButton';

const props = defineProps<{ entry: EldraBlockEntry<'opening'> }>();
const { data, entryId } = useBlockData(props, 'opening');
const { t } = useI18n();
const editing = useEditing();
const authorLink = useAuthorLink();
const uid = useUiId();
const headingId = `opening-${uid}`;
const wordsId = `opening-words-${uid}`;

const heading = computed(() => authorText(data.value.heading));
const text = computed(() => authorText(data.value.text));
const button = computed(() => authorLink(data.value.button, data.value.buttonLabel));
const low = computed(() => data.value.size === 'low');
const ownPhonePicture = computed(() => !!data.value.phonePicture?.url);

const box = computed(() =>
  low.value
    ? 'aspect-3/2 @mid:aspect-auto @mid:h-[min(38cqw,540px)]'
    : 'aspect-square @mid:aspect-auto @mid:h-[min(44cqw,620px)]'
);
/** With two pictures the browser fetches the hidden one in its smallest size. */
const WIDE = '(min-width: 43.8125rem)';
</script>

<template>
  <Section
    v-if="heading || editing"
    data-hotel-opening
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
    class="opening"
    :class="{ 'opening-low': low }"
  >
    <UiImageSlot
      :picture="data.picture"
      empty="sky"
      square
      priority
      :sizes="ownPhonePicture ? `${WIDE} 100vw, 1px` : '100vw'"
      :framing="{ x: 0.5, y: 0.62, zoom: 1 }"
      class="opening-photo"
      :class="[box, ownPhonePicture ? '@mid:block hidden' : '']"
      :entry-id="entryId"
      field-path="picture"
    />
    <UiImageSlot
      v-if="ownPhonePicture"
      :picture="data.phonePicture"
      empty="sky"
      square
      priority
      :sizes="`${WIDE} 1px, 100vw`"
      class="opening-photo @mid:hidden"
      :class="box"
      :entry-id="entryId"
      field-path="phonePicture"
    />
    <component
      :is="'style'"
      v-if="button"
      :key="button.to.href"
      v-html="sameButtonCss(wordsId, button.to.href)"
    />
    <Container
      :id="wordsId"
      width="wide"
      class="opening-words @mid:grid @mid:grid-cols-3 @mid:items-end @mid:gap-x-2 @mid:pt-10 pt-6"
    >
      <h1
        v-if="heading"
        :id="headingId"
        :style="longWord(heading)"
        class="text-display @mid:col-span-2"
      >
        {{ heading }}
      </h1>
      <EditorPlaceholder v-else inline class="@mid:col-span-2" :label="t('editor.heading')" />
      <div v-if="text || button">
        <p v-if="text" class="text-body-lg @mid:mt-0 mt-3 mb-5 text-balance">{{ text }}</p>
        <Button
          v-if="button"
          v-bind="button.to"
          variant="primary"
          size="lg"
          class="button-fits @mid:w-auto swipe-line w-full"
          >{{ button.label }}</Button
        >
      </div>
    </Container>
  </Section>
</template>
