<script setup lang="ts">
import { computed, inject } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { ICON_STROKE_WIDTH } from '../icon/sizes';
import { MENU_CLOSE_KEY } from './context';
import type { MenuItemProps } from './types';

const eldra = useEldraScope();

const props = withDefaults(defineProps<MenuItemProps>(), {
  icon: undefined,
  tone: 'default',
  disabled: false,
  classes: undefined,
});

const emit = defineEmits<{
  select: [];
}>();

const closeMenu = inject(MENU_CLOSE_KEY, undefined);

function onClick(): void {
  if (props.disabled) return;
  // Closed first: a dialog opened from `select` then returns focus to the trigger, not to this item.
  closeMenu?.();
  emit('select');
}

const stateClass = computed(() => {
  if (props.disabled) return 'eldra:cursor-not-allowed eldra:text-muted';
  const tone = props.tone === 'danger' ? 'eldra:text-danger' : 'eldra:text-text';
  return `eldra:cursor-pointer eldra:hover:bg-surface-strong ${tone}`;
});
</script>

<template>
  <button
    type="button"
    role="menuitem"
    tabindex="-1"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :aria-disabled="disabled ? 'true' : undefined"
    :class="[
      'eldra:flex eldra:min-h-9 eldra:w-full eldra:items-center eldra:gap-2 eldra:rounded-sm eldra:px-2 eldra:py-1.5',
      'eldra:text-start eldra:text-select-option eldra:eldra-focus-inset',
      stateClass,
    ]"
    @click="onClick"
  >
    <component
      :is="icon"
      v-if="icon"
      data-part="icon"
      :class="['eldra:size-4.5 eldra:shrink-0', classes?.icon]"
      :stroke-width="ICON_STROKE_WIDTH"
      aria-hidden="true"
      focusable="false"
    />
    <span data-part="label" :class="['eldra:min-w-0 eldra:flex-1', classes?.label]">{{
      label
    }}</span>
  </button>
</template>
