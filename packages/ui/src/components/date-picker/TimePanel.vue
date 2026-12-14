<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import type { UiMessages } from '../../messages/en-US';
import { CHEVRON_DOWN_PATHS, CHEVRON_UP_PATHS, CLOCK_PATHS } from '../../icons/paths';
import type { TimeOfDay } from './dateMath';
import PickerGrid, { type PickerGridItem } from './PickerGrid.vue';
import PickerIcon from './PickerIcon.vue';

/**
 * `DatePicker`'s time view: an hour and a minute, each with a step up and a step down, and a
 * button on the number that lays a grid over the view to pick it (every hour; the minutes in
 * `gridStep`s). Arrow Up and Down on a number step it too.
 */

const props = defineProps<{
  value: TimeOfDay;
  /** Minutes a step adds or takes off. */
  minuteStep: number;
  /** Minutes between two choices in the minute grid. */
  gridStep: number;
  messages: UiMessages;
  /** The host's own button under the view closes a grid, so the grid draws none. */
  hostBack?: boolean;
}>();

const emit = defineEmits<{ change: [value: TimeOfDay]; grid: [open: boolean] }>();

const eldra = useEldraScope();
type Part = 'hour' | 'minute';
const grid = ref<Part | null>(null);
watch(grid, (open) => emit('grid', open !== null));
const root = ref<HTMLElement | null>(null);
const pad = (n: number): string => String(n).padStart(2, '0');

function step(part: Part, delta: number): void {
  const { hour, minute } = props.value;
  if (part === 'hour') emit('change', { hour: (hour + delta + 24) % 24, minute });
  else {
    const next = minute + delta * props.minuteStep;
    const wrapped = ((next % 60) + 60) % 60;
    emit('change', { hour, minute: wrapped });
  }
}

function onNumberKeydown(part: Part, event: KeyboardEvent): void {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  step(part, event.key === 'ArrowUp' ? 1 : -1);
}

const hourItems = computed<PickerGridItem[]>(() =>
  Array.from({ length: 24 }, (_, hour) => ({ value: hour, label: pad(hour) }))
);
const minuteItems = computed<PickerGridItem[]>(() =>
  Array.from({ length: Math.ceil(60 / props.gridStep) }, (_, i) => ({
    value: i * props.gridStep,
    label: pad(i * props.gridStep),
  }))
);

function closeGrid(part: Part): void {
  grid.value = null;
  void nextTick(() =>
    root.value?.querySelector<HTMLElement>(`[data-time-number="${part}"]`)?.focus()
  );
}

defineExpose({
  /** Close the hour or minute grid, returning focus to its number. */
  closeGrid: () => {
    if (grid.value) closeGrid(grid.value);
  },
});

function pick(part: Part, value: number): void {
  emit(
    'change',
    part === 'hour' ? { ...props.value, hour: value } : { ...props.value, minute: value }
  );
  closeGrid(part);
}

const STEP =
  'eldra:inline-flex eldra:size-10 eldra:items-center eldra:justify-center eldra:rounded-md eldra:border eldra:border-border-strong eldra:text-muted eldra:eldra-focus eldra:cursor-pointer eldra:hover:bg-surface eldra:hover:text-text';
const NUMBER =
  'eldra:inline-flex eldra:size-10 eldra:items-center eldra:justify-center eldra:rounded-md eldra:text-body eldra:tabular-nums eldra:text-text eldra:eldra-focus eldra:cursor-pointer eldra:hover:bg-surface';
</script>

<template>
  <div
    ref="root"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    role="group"
    :aria-label="messages.datePickerTime"
    data-part="time"
    class="eldra:relative eldra:flex eldra:min-h-60 eldra:items-center eldra:justify-center eldra:gap-10"
    :inert="grid !== null || undefined"
  >
    <template v-for="(part, i) in ['hour', 'minute'] as const" :key="part">
      <span v-if="i === 1" class="eldra:text-body-sm eldra:text-text" aria-hidden="true">:</span>
      <div class="eldra:flex eldra:flex-col eldra:items-center eldra:gap-2">
        <button
          type="button"
          :class="STEP"
          :aria-label="
            part === 'hour' ? messages.datePickerNextHour : messages.datePickerNextMinute
          "
          @click="step(part, 1)"
        >
          <PickerIcon :paths="CHEVRON_UP_PATHS" />
        </button>
        <button
          type="button"
          :data-time-number="part"
          :class="NUMBER"
          :aria-label="`${part === 'hour' ? messages.datePickerHour : messages.datePickerMinute}, ${pad(part === 'hour' ? value.hour : value.minute)}`"
          aria-haspopup="listbox"
          :aria-expanded="grid === part ? 'true' : 'false'"
          @click="grid = part"
          @keydown="onNumberKeydown(part, $event)"
        >
          {{ pad(part === 'hour' ? value.hour : value.minute) }}
        </button>
        <button
          type="button"
          :class="STEP"
          :aria-label="
            part === 'hour' ? messages.datePickerPreviousHour : messages.datePickerPreviousMinute
          "
          @click="step(part, -1)"
        >
          <PickerIcon :paths="CHEVRON_DOWN_PATHS" />
        </button>
      </div>
    </template>
  </div>
  <PickerGrid
    v-if="grid === 'hour'"
    :items="hourItems"
    :selected="value.hour"
    :label="messages.datePickerHour"
    :back-label="hostBack ? undefined : messages.datePickerBackToTime"
    :back-icon="CLOCK_PATHS"
    @pick="pick('hour', $event)"
    @close="closeGrid('hour')"
  />
  <PickerGrid
    v-else-if="grid === 'minute'"
    :items="minuteItems"
    :selected="value.minute"
    :label="messages.datePickerMinute"
    :back-label="hostBack ? undefined : messages.datePickerBackToTime"
    :back-icon="CLOCK_PATHS"
    fill
    @pick="pick('minute', $event)"
    @close="closeGrid('minute')"
  />
</template>
