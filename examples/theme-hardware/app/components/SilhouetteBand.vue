<script setup lang="ts">
/** Where there is nothing to show: outlines of tools on the wall, and what to do next in a white box. */
import { useSlots } from 'vue';
import ToolShape from './ToolShape.vue';

withDefaults(defineProps<{ title: string; text?: string; tools?: 'pliers' | 'measures' }>(), {
  text: undefined,
  tools: 'pliers',
});
const slots = useSlots();
const TOOLS = {
  pliers: [
    ['waterpump', '300px'],
    ['mallet', '360px'],
    ['pliers', '290px'],
  ],
  measures: [
    ['tape', '202px'],
    ['level', '380px'],
    ['adjustable', '290px'],
  ],
} as const;
</script>

<template>
  <div
    class="nothing-band pegboard mid:min-h-[420px] mid:p-6 relative flex min-h-[400px] items-end overflow-hidden rounded-lg p-3"
  >
    <div class="mid:gap-16 absolute inset-0 flex items-center justify-center gap-5">
      <ToolShape
        v-for="([name, height], index) in TOOLS[tools]"
        :key="name"
        :name="name"
        :style="{ height }"
        :class="['w-auto shrink-0', index === 0 && 'mid:ml-[34%]']"
      />
    </div>
    <div
      class="bg-background mid:w-auto mid:max-w-[440px] mid:px-8 mid:py-7 relative w-full rounded-lg px-6 py-[22px]"
    >
      <h2 class="text-[1.75rem] leading-[1.05] font-bold">{{ title }}</h2>
      <p v-if="text" class="mt-2">{{ text }}</p>
      <div v-if="slots.default" class="mt-5"><slot /></div>
    </div>
  </div>
</template>
