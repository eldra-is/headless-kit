<script setup lang="ts">
import { computed } from 'vue';
import { asideText } from '@eldrajs/rich-text';
import type { NodeComponentProps } from '../../types';

const props = defineProps<NodeComponentProps>();
const name = computed(() => asideText(props.attrs.attribution));
</script>

<template>
  <blockquote>
    <slot />
    <cite v-if="name">{{ name }}</cite>
  </blockquote>
</template>
