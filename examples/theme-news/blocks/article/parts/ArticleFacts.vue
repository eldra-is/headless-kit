<script setup lang="ts">
/** The few numbers or times of a story, in a panel of their own. */
import { computed } from 'vue';
import { useUiId } from '../../../app/composables/useUiId';
import { authorText } from '../../../app/utils/authorText';

const props = defineProps<{ heading?: string; facts?: EldraBlockData['article']['facts'] }>();
const id = `facts-${useUiId()}`;
const title = computed(() => authorText(props.heading));
const rows = computed(() =>
  (props.facts ?? []).filter(({ label, value }) => authorText(label) && authorText(value))
);
</script>

<template>
  <aside
    v-if="title && rows.length > 0"
    :aria-labelledby="id"
    class="bg-surface mid:mt-13 mid:px-10 mid:py-9 mt-10 rounded-lg px-6 py-6.5 leading-[1.45]"
  >
    <h2 :id="id" class="type-tile mb-3">{{ title }}</h2>
    <dl>
      <div
        v-for="(row, index) in rows"
        :key="index"
        class="mid:gap-6 flex justify-between gap-4 py-2.5"
      >
        <dt class="min-w-0 wrap-break-word">{{ row.label }}</dt>
        <dd class="text-right font-semibold tabular-nums">{{ row.value }}</dd>
      </div>
    </dl>
  </aside>
</template>
