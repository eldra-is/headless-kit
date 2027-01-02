<script setup lang="ts">
/** The shop's name drawn as wide as its box. The width of the letters is known, so no script measures them
 *  and nothing moves when the page opens. */
import { computed } from 'vue';
import { footerWord, WORD_HEIGHT, WORD_LEFT, WORD_LINE } from '../utils/wordmark';

const props = defineProps<{ name?: string }>();
const word = computed(() => footerWord(props.name));
</script>

<template>
  <svg
    v-if="word"
    aria-hidden="true"
    focusable="false"
    :viewBox="`0 0 ${word.width} ${WORD_HEIGHT}`"
    class="shop-word h-auto w-full"
  >
    <text :x="WORD_LEFT" :y="WORD_LINE" :textLength="word.length" lengthAdjust="spacingAndGlyphs">
      {{ word.text }}
    </text>
  </svg>
</template>
