<script setup lang="ts">
defineProps<{ entry: { id: string; data: Record<string, unknown> } }>();
</script>

<template>
  <section class="hero">
    <h1>{{ entry.data.heading }}</h1>
    <p>{{ entry.data.subheading }}</p>
    <!-- A live value marker, for `.eldra/live-ids.json` (generate.spec.ts). -->
    <span data-eldra-live="product:fixture-product:price" data-eldra-minor="4800">48</span>
    <slot name="actions"><span data-eldra-slot-fallback>Default action</span></slot>
  </section>
</template>
