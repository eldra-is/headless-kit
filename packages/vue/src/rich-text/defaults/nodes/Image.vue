<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { asideText, safeImageSrc } from '@eldrajs/rich-text';
import { imageSrcset } from '@eldrajs/sdk';
import type { NodeComponentProps } from '../../types';

defineOptions({ inheritAttrs: false });

const props = defineProps<NodeComponentProps>();
const fallthroughAttrs = useAttrs();

const src = computed(() => safeImageSrc(props.attrs.src));
const caption = computed(() => asideText(props.attrs.caption));
const credit = computed(() => asideText(props.attrs.credit));
const image = computed(() => {
  const srcset = src.value ? imageSrcset(src.value) : undefined;
  return {
    src: src.value,
    srcset,
    sizes: srcset ? '100vw' : undefined,
    alt: props.attrs.alt ?? '',
    title: props.attrs.title || undefined,
    'data-asset-id': props.attrs.assetId || undefined,
    loading: 'lazy' as const,
    decoding: 'async' as const,
    class: fallthroughAttrs.class,
    style: fallthroughAttrs.style as string | undefined,
  };
});
</script>

<template>
  <figure v-if="src && (caption || credit)">
    <img v-bind="image" />
    <figcaption>
      {{ caption }}
      <small v-if="credit">{{ credit }}</small>
    </figcaption>
  </figure>
  <img v-else-if="src" v-bind="image" />
</template>
