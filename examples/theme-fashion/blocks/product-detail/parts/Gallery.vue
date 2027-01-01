<script setup lang="ts">
/** The pictures of a product: the first across the whole side, then pairs, and nothing slides. On a small
 *  screen they are one row to swipe. Each opens in full size. */
import { computed, ref, watch } from 'vue';
import { Lightbox } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImageSlot from '../../../app/components/UiImageSlot.vue';
import type { StorefrontMedia } from '../../../app/storefront/types';

const SIDE = 1600;

const props = defineProps<{ images: StorefrontMedia[]; title: string }>();
const { t } = useI18n();
const open = ref(false);
const shown = ref(0);
const row = ref<HTMLElement | null>(null);
watch(
  () => props.images[0]?.src,
  () => {
    shown.value = 0;
    if (row.value) row.value.scrollLeft = 0;
  }
);
const pictures = computed(() =>
  props.images.map((image, index) => ({
    ...image,
    alt: image.alt || t('product.pictureOf', { title: props.title, index: index + 1 }),
    width: image.width ?? SIDE,
    height: image.height ?? SIDE,
  }))
);
const isFull = (index: number): boolean =>
  index === 0 || (index === pictures.value.length - 1 && pictures.value.length % 2 === 0);
function enlarge(index: number): void {
  shown.value = index;
  open.value = true;
}
</script>

<template>
  <div role="group" :aria-label="t('product.images')" class="min-w-0">
    <ul v-if="pictures.length > 0" ref="row" class="gallery">
      <li v-for="(picture, index) in pictures" :key="picture.src" :class="isFull(index) && 'full'">
        <button
          type="button"
          aria-haspopup="dialog"
          :aria-label="t('product.enlarge', { picture: picture.alt })"
          class="relative block size-full cursor-zoom-in overflow-hidden"
          @click="enlarge(index)"
        >
          <UiImageSlot
            :picture="{ url: picture.src }"
            :priority="index === 0"
            :sizes="
              isFull(index) ? '(min-width: 1001px) 58vw, 88vw' : '(min-width: 1001px) 29vw, 88vw'
            "
          />
        </button>
      </li>
    </ul>
    <div v-else class="gallery">
      <div class="full relative"><UiImageSlot /></div>
    </div>
    <Lightbox
      v-if="pictures.length > 0"
      v-model="open"
      v-model:index="shown"
      :images="pictures"
      :aria-label="t('product.viewer', { title })"
      zoom
    />
  </div>
</template>

<style scoped>
.gallery {
  display: flex;
  gap: var(--seam);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.gallery > * {
  flex: 0 0 88%;
  height: min(112vw, 80vh);
  scroll-snap-align: start;
}
.gallery > :only-child {
  flex-basis: 100%;
}
/* On a picture the ring is white with a dark one inside, so that it is seen on any photo. */
.gallery button:focus-visible {
  outline: 3px solid var(--color-background);
  outline-offset: -5px;
}
.gallery button:focus-visible::after {
  content: '';
  position: absolute;
  inset: 5px;
  border: 3px solid var(--color-text);
}
@media (width > 1000px) {
  .gallery {
    display: grid;
    overflow: visible;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .gallery > * {
    height: auto;
    aspect-ratio: 1 / 1.28;
  }
  .gallery > .full {
    grid-column: 1 / -1;
    aspect-ratio: 1 / 1.24;
  }
}
</style>
