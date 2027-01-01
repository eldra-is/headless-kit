<script setup lang="ts">
/** One large picture, the others under it, and all of them full screen on a click. */
import { computed, ref, watch } from 'vue';
import { Lightbox } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImage from '../../../app/components/ui/UiImage.vue';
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
      class="bg-surface eldra-focus mid:mx-0 mid:h-[560px] relative -mx-1 block h-[320px] w-[calc(100%+0.5rem)] cursor-zoom-in overflow-hidden rounded-xl mid:w-full"
      @click="open = true"
    >
      <UiImage
        :src="image.src"
        alt=""
        priority
        fill
        sizes="(min-width: 1101px) 660px, 100vw"
        :classes="{
          frame: 'bg-transparent',
          media: shown === 0 ? 'object-contain p-6 mid:p-14' : 'object-cover',
        }"
      />
    </button>
    <div
      v-else
      class="bg-surface mid:h-[560px] font-heading mid:p-14 mid:text-[3rem] flex h-[320px] items-end rounded-xl p-6 text-3xl leading-none font-bold"
      aria-hidden="true"
    >
      {{ title }}
    </div>
    <ul v-if="images.length > 1" class="mt-3.5 flex flex-wrap gap-3">
      <li v-for="(picture, index) in images" :key="picture.src">
        <button
          type="button"
          :aria-label="t('product.picture', { index: index + 1, count: images.length })"
          :aria-current="index === shown ? 'true' : undefined"
          class="thumb bg-surface eldra-focus mid:h-22 mid:w-28 relative block h-18 w-[92px] cursor-pointer overflow-hidden rounded-[18px]"
          @click="shown = index"
        >
          <UiImage
            :src="picture.src"
            alt=""
            fill
            sizes="112px"
            :classes="{
              frame: 'bg-transparent',
              media: index === 0 ? 'object-contain p-3' : 'object-cover',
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
  border: 3px solid var(--color-primary);
  border-radius: inherit;
}
</style>
