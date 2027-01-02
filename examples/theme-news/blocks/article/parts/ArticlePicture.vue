<script setup lang="ts">
/** The picture of an article, cropped where the editor framed it, in the shape its class gives it. */
import { DEFAULT_IMAGE_FRAMING } from '@eldrajs/theme-vue';
import UiImage from '../../../app/components/ui/UiImage.vue';

defineProps<{ image: EldraMedia; entryId: string; sizes: string; priority?: boolean }>();
</script>

<template>
  <div class="relative overflow-hidden rounded-lg">
    <UiImage
      fill
      :src="image.url"
      :alt="image.altText ?? ''"
      :framing="image.framing ?? DEFAULT_IMAGE_FRAMING"
      :sizes="sizes"
      :priority="priority"
      :entry-id="entryId"
      field-path="image"
      :classes="{ frame: 'bg-surface' }"
    />
  </div>
</template>
