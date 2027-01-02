<script setup lang="ts">
/** A place for a picture that fills its box. Without one it is flat colour with a piece of the shop's name,
 *  which runs on across the slots of a row: four cards spell it together. */
import type { ImageFraming } from '@eldrajs/theme-vue';
import UiImage from './ui/UiImage.vue';

export interface SlotPicture {
  url?: string;
  altText?: string;
  framing?: ImageFraming | null;
}

withDefaults(
  defineProps<{
    picture?: SlotPicture | null;
    alt?: string;
    sizes?: string;
    priority?: boolean;
    /** This slot's place in the row, and how many slots share the name. */
    index?: number;
    share?: number;
    tone?: 'surface' | 'wine' | 'ink' | 'inset';
    /** Room under the name for the words that lie on the picture. */
    wordClass?: string;
    imageClass?: string;
  }>(),
  {
    picture: null,
    alt: '',
    sizes: '100vw',
    priority: false,
    index: 0,
    share: 1,
    tone: 'surface',
    wordClass: 'inset-y-0',
    imageClass: '',
  }
);

const TONES = {
  surface: 'bg-surface text-surface-strong',
  wine: 'bg-accent text-accent-tone',
  ink: 'bg-text text-ink-tone',
  inset: 'bg-accent-tone text-accent-tone-strong',
};
</script>

<template>
  <span class="slot absolute inset-0 block overflow-hidden" :class="TONES[tone]">
    <UiImage
      v-if="picture?.url"
      :src="picture.url"
      :alt="alt"
      :framing="picture.framing"
      fill
      :sizes="sizes"
      :priority="priority"
      :classes="{ frame: 'bg-transparent', media: imageClass }"
    />
    <span
      v-else
      aria-hidden="true"
      class="word-run"
      :class="wordClass"
      :style="{ '--place': index % share, '--share': share }"
    >
      <svg focusable="false"><use href="#shop-word" width="100%" height="100%" /></svg>
    </span>
  </span>
</template>
