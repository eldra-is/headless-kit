<script setup lang="ts">
import { computed } from 'vue';
import { useEldraLook } from '@eldrajs/theme-vue';

defineProps<{ entry: { id: string; data: Record<string, unknown> } }>();
const look = useEldraLook();
/** What CSS cannot say: how far a carousel moves. */
const step = computed(() => (look.value === 'calm' ? 4 : 1));
</script>

<template>
  <section class="hero" :data-step="step">
    <h1>{{ entry.data.heading }}</h1>
    <p>{{ entry.data.subheading }}</p>
    <slot name="actions" />
  </section>
</template>
