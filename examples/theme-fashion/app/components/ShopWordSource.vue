<script setup lang="ts">
/** The name every empty picture slot of the page shows a piece of (`PictureSlot.vue`), written once. */
import { computed } from 'vue';
import { slotWord, WORD_HEIGHT, WORD_LEFT, WORD_LINE } from '../utils/wordmark';

const props = defineProps<{ name?: string }>();
const word = computed(() => slotWord(props.name));
</script>

<template>
  <svg v-if="word" aria-hidden="true" focusable="false" class="absolute size-0 overflow-hidden">
    <symbol
      id="shop-word"
      :viewBox="`0 0 ${word.width} ${WORD_HEIGHT}`"
      preserveAspectRatio="xMinYMax meet"
      class="shop-word"
    >
      <text :x="WORD_LEFT" :y="WORD_LINE" :textLength="word.length" lengthAdjust="spacingAndGlyphs">
        {{ word.text }}
      </text>
    </symbol>
  </svg>
</template>
