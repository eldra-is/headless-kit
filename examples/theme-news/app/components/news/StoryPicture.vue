<script setup lang="ts">
/**
 * A story's picture in a list, in the shape its class gives it and cropped where the editor framed it.
 * The headline beside it says it all, so it has no alt text.
 */
import { DEFAULT_IMAGE_FRAMING } from '@eldrajs/theme-vue';
import UiImage from '../ui/UiImage.vue';

withDefaults(
  defineProps<{
    image: EldraMedia;
    /** The widths it is drawn at, for the browser to pick a file by. */
    sizes: string;
    priority?: boolean;
  }>(),
  { priority: false }
);
</script>

<template>
  <div class="story-picture relative overflow-hidden rounded-lg">
    <UiImage
      fill
      :src="image.url"
      alt=""
      :framing="image.framing ?? DEFAULT_IMAGE_FRAMING"
      :sizes="sizes"
      :priority="priority"
      :classes="{ frame: 'bg-surface' }"
    />
  </div>
</template>
