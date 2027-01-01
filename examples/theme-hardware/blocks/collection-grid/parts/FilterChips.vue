<script lang="ts">
export interface FilterChip {
  facetId: string;
  value: string;
  label: string;
}
</script>

<script setup lang="ts">
/** The filters in use, each a button that takes itself off. */
import { ref } from 'vue';
import { Button, useMessages } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';

const props = defineProps<{ chips: readonly FilterChip[] }>();
const emit = defineEmits<{ remove: [chip: FilterChip, index: number]; clear: [] }>();

const { t } = useI18n();
const ui = useMessages();
const root = ref<HTMLElement | null>(null);

/** The chip now standing where one was taken off, or the button that clears them all. */
function focusChip(index: number): void {
  const buttons = root.value?.querySelectorAll<HTMLElement>('button');
  buttons?.[Math.min(index, props.chips.length)]?.focus();
}
defineExpose({ focusChip });
</script>

<template>
  <ul ref="root" :aria-label="ui.filterPanelApplied" class="flex flex-wrap items-center gap-2">
    <li v-for="(chip, index) in chips" :key="`${chip.facetId}:${chip.value}`">
      <Button
        type="button"
        variant="primary"
        size="sm"
        class="bg-surface-strong text-text hover:bg-surface-strong h-auto min-h-9 gap-1.5 border-0 py-1 ps-4 pe-2.5 text-[0.9375rem] hover:underline"
        @click="emit('remove', chip, index)"
      >
        {{ chip.label }}<span class="sr-only">{{ t('grid.removeChip') }}</span>
        <template #trailingIcon><EldraIcon name="x" size="sm" /></template>
      </Button>
    </li>
    <li>
      <Button type="button" variant="link" size="sm" class="min-h-9" @click="emit('clear')">{{
        t('grid.clearFilters')
      }}</Button>
    </li>
  </ul>
</template>
