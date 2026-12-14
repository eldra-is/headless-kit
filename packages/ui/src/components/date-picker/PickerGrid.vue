<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useUiId } from '../../utils/id';
import PickerIcon from './PickerIcon.vue';

/**
 * A view laid over a `DateCalendar` or a time view to pick one value from a grid: a month, a year,
 * an hour, a minute. A `listbox` of three columns with one tab stop; the arrows move it (Up and
 * Down a row), Home and End to the ends, Enter or Space picks, Escape closes the view (and only the
 * view: the key is consumed, so a popup or a `<dialog>` around it stays open). The button under it
 * closes it too.
 */

export interface PickerGridItem {
  value: number;
  label: string;
  /** Its accessible name when the label alone is not enough (`December 2026`). */
  name?: string;
  disabled?: boolean;
}

const props = defineProps<{
  items: PickerGridItem[];
  selected: number | null;
  /** The listbox's accessible name. */
  label: string;
  /** The button under the grid; none when its host draws one of its own. */
  backLabel?: string;
  backIcon: readonly string[];
  /** Twelve items spread over the whole view; more scroll. */
  fill?: boolean;
}>();

const emit = defineEmits<{ pick: [value: number]; close: [] }>();

const eldra = useEldraScope();
const baseId = useUiId('picker-grid');
const list = ref<HTMLElement | null>(null);
const COLUMNS = 3;

const startIndex = (): number => {
  const at = props.items.findIndex((item) => item.value === props.selected);
  return at === -1 ? 0 : at;
};
const active = ref(startIndex());

function focusActive(): void {
  void nextTick(() => {
    const option = list.value?.querySelector<HTMLElement>(`[data-index="${active.value}"]`);
    option?.focus({ preventScroll: true });
    option?.scrollIntoView?.({ block: 'center' });
  });
}

onMounted(focusActive);

function move(to: number): void {
  active.value = Math.min(props.items.length - 1, Math.max(0, to));
  focusActive();
}

function pick(index: number): void {
  const item = props.items[index];
  if (!item || item.disabled) return;
  emit('pick', item.value);
}

function onRootKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  emit('close');
}

function onKeydown(event: KeyboardEvent): void {
  const moves: Record<string, number> = {
    ArrowLeft: active.value - 1,
    ArrowRight: active.value + 1,
    ArrowUp: active.value - COLUMNS,
    ArrowDown: active.value + COLUMNS,
    Home: 0,
    End: props.items.length - 1,
  };
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    pick(active.value);
    return;
  }
  const to = moves[event.key];
  if (to === undefined) return;
  event.preventDefault();
  move(to);
}

const optionClass = (item: PickerGridItem) => [
  'eldra:flex eldra:h-11 eldra:items-center eldra:justify-center eldra:rounded-md eldra:text-body eldra:tabular-nums eldra:eldra-focus',
  item.disabled
    ? 'eldra:text-muted/60 eldra:cursor-not-allowed'
    : item.value === props.selected
      ? 'eldra:bg-primary eldra:text-primary-contrast eldra:cursor-pointer'
      : 'eldra:text-text eldra:cursor-pointer eldra:hover:bg-surface',
];

const listClass = computed(() => [
  'eldra:grid eldra:min-h-0 eldra:flex-1 eldra:grid-cols-3 eldra:gap-x-1.5 eldra:gap-y-1.5 eldra:p-0.5',
  props.fill ? 'eldra:content-around' : 'eldra:content-start eldra:overflow-y-auto',
]);
</script>

<template>
  <div
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="overlay"
    @keydown="onRootKeydown"
    class="eldra:absolute eldra:inset-0 eldra:z-1 eldra:flex eldra:flex-col eldra:gap-1.5 eldra:bg-[color:var(--eldra-date-picker-panel-background,var(--eldra-color-background))]"
  >
    <div ref="list" role="listbox" :aria-label="label" :class="listClass" @keydown="onKeydown">
      <div
        v-for="(item, index) in items"
        :id="`${baseId}-${index}`"
        :key="item.value"
        role="option"
        :data-index="index"
        :data-value="item.value"
        :aria-selected="item.value === selected ? 'true' : 'false'"
        :aria-disabled="item.disabled ? 'true' : undefined"
        :aria-label="item.name"
        :tabindex="index === active ? 0 : -1"
        :class="optionClass(item)"
        @click="pick(index)"
        @focus="active = index"
      >
        {{ item.label }}
      </div>
    </div>
    <div v-if="backLabel" class="eldra:flex eldra:justify-center">
      <button
        type="button"
        data-part="back"
        class="eldra:inline-flex eldra:h-9 eldra:items-center eldra:justify-center eldra:rounded-md eldra:px-9 eldra:text-muted eldra:eldra-focus eldra:cursor-pointer eldra:hover:bg-surface eldra:hover:text-text"
        :aria-label="backLabel"
        @click="emit('close')"
      >
        <PickerIcon :paths="backIcon" />
      </button>
    </div>
  </div>
</template>
