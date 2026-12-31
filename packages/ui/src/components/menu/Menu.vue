<script setup lang="ts">
import { mergeProps, nextTick, provide, ref } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import Popover from '../popover/Popover.vue';
import { MENU_CLOSE_KEY } from './context';
import type { MenuProps } from './types';

const eldra = useEldraScope();

withDefaults(defineProps<MenuProps>(), {
  modelValue: undefined,
  placement: 'bottom-start',
  ariaLabel: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const popover = ref<InstanceType<typeof Popover> | null>(null);
const list = ref<HTMLElement | null>(null);

function close(): void {
  popover.value?.close();
}
provide(MENU_CLOSE_KEY, close);

function items(): HTMLElement[] {
  return Array.from(list.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
}

/** Focuses the item at `index` once the panel is in the DOM; `-1` is the last one. */
async function focusItem(index: number): Promise<void> {
  await nextTick();
  items().at(index)?.focus();
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey;
}

function onTriggerKeydown(event: KeyboardEvent): void {
  // A held Enter that has just selected an item would click the trigger and reopen the menu.
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault();
    return;
  }
  if (hasModifier(event) || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
  const trigger = event.currentTarget as HTMLElement;
  if (trigger.matches(':disabled, [aria-disabled="true"]')) return;
  event.preventDefault();
  popover.value?.open();
  void focusItem(event.key === 'ArrowDown' ? 0 : -1);
}

function onPanelKeydown(event: KeyboardEvent): void {
  // The Enter that opened the menu, still held down, would select the first item.
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault();
    return;
  }
  // Tab leaves the menu with a modifier too: Option+Tab is how Safari reaches buttons by default.
  if (hasModifier(event) && event.key !== 'Tab') return;
  const all = items();
  const current = all.findIndex((item) => item === document.activeElement);
  let next: number;
  switch (event.key) {
    case 'ArrowDown':
      next = (current + 1) % all.length;
      break;
    case 'ArrowUp':
      next = current <= 0 ? all.length - 1 : current - 1;
      break;
    case 'Home':
      next = 0;
      break;
    case 'End':
      next = all.length - 1;
      break;
    case 'Tab':
      // Not prevented: with focus back on the trigger, the browser tabs on from there.
      close();
      return;
    case 'Escape':
      // Stopped here, or an overlay the menu sits in closes on the same key press.
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    default:
      return;
  }
  event.preventDefault();
  all[next]?.focus();
}
</script>

<template>
  <Popover
    ref="popover"
    role="menu"
    tabindex="-1"
    class="eldra:outline-none"
    haspopup="menu"
    labelled-by-trigger
    :model-value="modelValue"
    :placement="placement"
    :aria-label="ariaLabel"
    :classes="classes"
    @update:model-value="emit('update:modelValue', $event)"
    @open="focusItem(0)"
    @keydown="onPanelKeydown"
  >
    <template #trigger="{ open, attrs }">
      <slot
        name="trigger"
        :open="open"
        :attrs="mergeProps(attrs, { onKeydown: onTriggerKeydown })"
      />
    </template>
    <div
      ref="list"
      :data-eldra-slot="eldra.slotHost('default')"
      :data-eldra-scope="eldra.scope"
      data-part="list"
      :class="[
        'eldra:eldra-select-panel-height eldra:min-w-40 eldra:overflow-y-auto eldra:p-1',
        classes?.list,
      ]"
    >
      <slot />
    </div>
  </Popover>
</template>
