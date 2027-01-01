<script setup lang="ts">
/** A tool hanging at a slant on the wall, for a department with a cut-out picture, or the bare wall. */
withDefaults(defineProps<{ src?: string; size?: 'tile' | 'menu' | 'row' }>(), {
  src: undefined,
  size: 'tile',
});
const IMAGE = {
  tile: 'peg-tile hung top-[-4%] right-[16%] h-[86%] rotate-[24deg] mid:right-[13%]',
  menu: 'peg-menu hung top-[-10%] right-[38%] h-[120%] rotate-[38deg]',
  row: 'top-[-5%] left-7 h-[110%] rotate-[30deg]',
};
</script>

<template>
  <span class="pegboard absolute inset-0 overflow-hidden">
    <img
      v-if="src"
      :src="src"
      alt=""
      class="absolute w-auto max-w-none object-contain"
      :class="IMAGE[size]"
    />
  </span>
</template>
