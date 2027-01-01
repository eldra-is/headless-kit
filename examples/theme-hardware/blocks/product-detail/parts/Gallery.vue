<script setup lang="ts">
/** One large picture, the others under it, and all of them full screen on a click. */
import { computed, ref, watch } from 'vue';
import { Lightbox } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImage from '../../../app/components/ui/UiImage.vue';
import ToolShape from '../../../app/components/ToolShape.vue';
import type { StorefrontMedia } from '../../../app/storefront/types';

const SIDE = 1200;

const props = defineProps<{ images: StorefrontMedia[]; title: string }>();
const { t } = useI18n();
const shown = ref(0);
watch(
  () => props.images,
  () => (shown.value = 0)
);
const image = computed(() => props.images[shown.value]);
const open = ref(false);
const large = computed(() =>
  props.images.map(({ src, alt, width, height }) => ({
    src,
    alt,
    width: width ?? SIDE,
    height: height ?? SIDE,
  }))
);
</script>

<template>
  <div role="group" :aria-label="t('product.images')">
    <button
      v-if="image"
      type="button"
      aria-haspopup="dialog"
      :aria-label="`${t('product.enlarge')}: ${image.alt || title}`"
      class="bg-surface eldra-focus mid:h-[660px] relative block h-[420px] w-full cursor-zoom-in overflow-hidden rounded-lg"
      @click="open = true"
    >
      <UiImage
        :src="image.src"
        alt=""
        priority
        fill
        sizes="(min-width: 1101px) 720px, 100vw"
        :classes="{ frame: 'bg-surface', media: 'object-contain p-5 mid:p-9' }"
      />
    </button>
    <div
      v-else
      class="pegboard mid:h-[660px] flex h-[420px] items-center justify-center rounded-lg"
      aria-hidden="true"
    >
      <ToolShape name="mallet" class="h-2/3 w-auto" />
    </div>
    <ul v-if="images.length > 1" class="mt-2 flex flex-wrap gap-2">
      <li v-for="(picture, index) in images" :key="picture.src">
        <button
          type="button"
          :aria-label="t('product.picture', { index: index + 1, count: images.length })"
          :aria-current="index === shown ? 'true' : undefined"
          class="thumb bg-surface eldra-focus mid:size-24 relative block size-18 cursor-pointer overflow-hidden rounded-md"
          @click="shown = index"
        >
          <UiImage
            :src="picture.src"
            alt=""
            fill
            sizes="96px"
            :classes="{
              frame: 'bg-surface',
              media: index === 0 ? 'object-contain p-2' : 'object-cover',
            }"
          />
        </button>
      </li>
    </ul>
    <Lightbox
      v-if="images.length > 0"
      v-model="open"
      v-model:index="shown"
      :images="large"
      :aria-label="t('product.viewer', { title })"
      thumbnails
      zoom
    />
  </div>
</template>

<style scoped>
.thumb[aria-current='true']::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 2.5px solid var(--color-text);
  border-radius: inherit;
}
</style>
