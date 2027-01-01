<script setup lang="ts">
/** The outline of one tool in the colour of the wall: decoration, where there is no product to show. */
import { computed } from 'vue';
import { TOOL_SHAPES, type ToolShapeName } from '../toolShapes';

const props = defineProps<{ name: ToolShapeName }>();
const shape = computed(() => TOOL_SHAPES[props.name]);
</script>

<template>
  <svg
    class="text-silhouette"
    :viewBox="`0 0 ${shape.width} ${shape.height}`"
    :width="shape.width"
    :height="shape.height"
    fill="currentColor"
    fill-rule="evenodd"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="shape.d" />
  </svg>
</template>
