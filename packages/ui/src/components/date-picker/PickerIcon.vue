<script setup lang="ts">
import { useEldraScope } from '../../composables/useEldraScope';

/** A Tabler outline icon from its paths, stroke 1.75. Decorative: what holds it is named. */
defineProps<{ paths: readonly string[] }>();
const eldra = useEldraScope();
</script>

<template>
  <svg
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    class="eldra:size-5 eldra:shrink-0"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="d in paths" :key="d" :d="d" />
  </svg>
</template>
