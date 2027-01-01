<script setup lang="ts">
/**
 * One picture of a block, in a box the caller sizes with `class`, or the drawing that stands for it.
 * In the editor the empty box also says what to do.
 */
import { EditorPlaceholder } from '@eldrajs/ui';
import { DEFAULT_IMAGE_FRAMING, type ImageFraming } from '@eldrajs/theme-core';
import { useI18n } from 'vue-i18n';
import { useEditing } from '../composables/useEditing';
import EmptyPicture from './EmptyPicture.vue';
import UiImage from './ui/UiImage.vue';

withDefaults(
  defineProps<{
    picture?: EldraMedia | null;
    empty: 'ridges' | 'sky' | 'bed' | 'plate';
    sizes: string;
    /** Repeats a picture beside it, so it is not read out again. */
    decorative?: boolean;
    priority?: boolean;
    square?: boolean;
    /** Where the crop sits while the merchant has not framed the picture. */
    framing?: ImageFraming;
    entryId?: string;
    fieldPath?: string;
  }>(),
  {
    picture: null,
    framing: () => ({ ...DEFAULT_IMAGE_FRAMING }),
    entryId: undefined,
    fieldPath: undefined,
  }
);

const { t } = useI18n();
const editing = useEditing();
</script>

<template>
  <UiImage
    v-if="picture?.url"
    :src="picture.url"
    :alt="decorative ? '' : (picture.altText ?? '')"
    :framing="picture.framing ?? framing"
    :entry-id="entryId"
    :field-path="fieldPath"
    :sizes="sizes"
    :priority="priority"
    :classes="{ frame: square ? 'h-full' : 'h-full rounded-md' }"
  />
  <div v-else class="relative overflow-hidden" :class="{ 'rounded-md': !square }">
    <EmptyPicture :kind="empty" />
    <EditorPlaceholder
      v-if="editing && fieldPath"
      inline
      class="absolute bottom-3 left-3"
      :label="t('editor.picture')"
    />
  </div>
</template>
