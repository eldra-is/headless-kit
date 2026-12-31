<script setup lang="ts">
import { computed, provide, ref, shallowRef } from 'vue';
import { CHIP_GROUP_KEY, type ChipGroupContext, type ChipGroupEntry } from './context';
import type { ChipGroupProps } from './types';
import { useEldraScope } from '../../composables/useEldraScope';

const eldra = useEldraScope();

const props = withDefaults(defineProps<ChipGroupProps>(), {
  multiple: true,
  required: false,
  disabled: false,
});

const emit = defineEmits<{
  'update:modelValue': [values: string[]];
}>();

function isSelected(value: string): boolean {
  return props.modelValue.includes(value);
}

/** Toggles `value` in `modelValue` and emits a new array — never the one it was given, the same
 *  rule `CheckboxGroup`'s own `toggle` follows, so a parent holding the old array in `v-model` is
 *  never mutated under it. */
function toggle(value: string): void {
  if (props.disabled) return;
  lastToggled.value = value;
  const next = isSelected(value)
    ? props.modelValue.filter((v) => v !== value)
    : props.multiple
      ? [...props.modelValue, value]
      : [value];
  emit('update:modelValue', next);
}

const entries = shallowRef<ChipGroupEntry[]>([]);

function register(entry: ChipGroupEntry): () => void {
  entries.value = [...entries.value, entry];
  return () => {
    entries.value = entries.value.filter((registered) => registered !== entry);
  };
}

/** Sorted by the DOM, because a chip inserted later registers last wherever it sits. */
function enabledChips(): ChipGroupEntry[] {
  return entries.value
    .filter((entry) => entry.enabled())
    .sort((a, b) =>
      a.el().compareDocumentPosition(b.el()) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    );
}

/** Holds the tab stop on a chip that was just cleared, which still has focus. */
const lastToggled = ref<string>();

const tabStop = computed(() => {
  const chips = enabledChips();
  const stop =
    chips.find((chip) => isSelected(chip.value())) ??
    chips.find((chip) => chip.value() === lastToggled.value) ??
    chips[0];
  return stop?.value();
});

const ARROW_DELTA: Record<string, 1 | -1 | undefined> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

function onKeydown(event: KeyboardEvent): void {
  const delta = ARROW_DELTA[event.key];
  if (!delta || event.altKey || event.ctrlKey || event.metaKey) return;
  const chips = enabledChips();
  const index = chips.findIndex((chip) => chip.el() === event.target);
  if (index === -1) return;
  event.preventDefault();
  const next = chips[(index + delta + chips.length) % chips.length]!;
  next.el().focus();
  // Through the chip's own click, so it emits `select` as for a press.
  if (!isSelected(next.value())) next.el().click();
}

/**
 * This is the group's whole contribution to a child `Chip`: it does not render its children — a
 * consumer places `<Chip value="…" selectable>`s in the default slot, the same shape
 * `ButtonGroup` uses — so this is the only channel a member chip has to its selected state and a
 * way to flip it. See `context.ts`.
 */
const context = computed<ChipGroupContext>(() => ({
  isSelected,
  toggle,
  disabled: props.disabled,
  register,
  radio: props.multiple ? undefined : { required: props.required, tabStop: () => tabStop.value },
}));
provide(CHIP_GROUP_KEY, context);

/**
 * `tokens.json`'s `space-2` token (spec "Spacing and layout" table) is described explicitly as
 * "Gap between button icon and label, **chip gaps**, dropdown trigger icon gap" — the wrap gap a
 * group of chips uses, distinct from `space-3`'s "gap inside control groups" (`ButtonGroup`'s own
 * loose `gap-3`), which is a wider gap for a row of whole controls rather than a row of chips.
 */
const rootClass = 'eldra:flex eldra:flex-wrap eldra:gap-2';
</script>

<template>
  <div
    :data-eldra-slot="eldra.slotHost('default')"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :role="multiple ? 'group' : 'radiogroup'"
    :aria-label="ariaLabel"
    :aria-required="!multiple && required ? 'true' : undefined"
    :aria-disabled="disabled ? 'true' : undefined"
    :class="rootClass"
    @keydown="onKeydown"
  >
    <slot />
  </div>
</template>
