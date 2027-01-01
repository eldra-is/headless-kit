<script setup lang="ts">
/** A headline with what was searched for marked in it. */
import { computed } from 'vue';
import { highlight } from '../../news/search';

const props = defineProps<{ text: string; query: string }>();
const parts = computed(() => highlight(props.text, props.query));
</script>

<template>
  <template v-for="(part, index) in parts" :key="index"
    ><mark v-if="part.hit" class="bg-surface -mx-[0.1em] rounded-sm px-[0.1em] text-inherit">{{
      part.text
    }}</mark
    ><template v-else>{{ part.text }}</template></template
  >
</template>
