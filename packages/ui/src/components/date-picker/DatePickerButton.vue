<script setup lang="ts">
import { computed } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { CALENDAR_WEEK_PATHS, CLOCK_PATHS, X_PATHS } from '../../icons/paths';
import { calendarButton, clearButton } from './classes';

/**
 * A `DatePicker` icon button in its field, named by `label`: the calendar (or, in `time` mode, the
 * clock) button at the start, or the clear button at the end, both `Input`'s own clear button.
 */
const props = defineProps<{
  icon: 'calendar' | 'clock' | 'clear';
  label: string;
  size: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}>();

const eldra = useEldraScope();
const buttonClass = computed(() =>
  props.icon === 'clear' ? clearButton(props.size) : calendarButton(props.size)
);
const paths = computed(() =>
  props.icon === 'calendar' ? CALENDAR_WEEK_PATHS : props.icon === 'clock' ? CLOCK_PATHS : X_PATHS
);
</script>

<template>
  <button
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    type="button"
    :class="buttonClass"
    :aria-label="label"
    :disabled="disabled || undefined"
  >
    <!-- Tabler's outline icons at 1.125rem, stroke 1.75. Decorative: the button is named. -->
    <svg
      class="eldra:size-4.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path v-for="d in paths" :key="d" :d="d" />
    </svg>
  </button>
</template>
