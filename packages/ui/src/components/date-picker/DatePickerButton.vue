<script setup lang="ts">
import { computed } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { CALENDAR_PATHS, X_PATHS } from '../../icons/paths';
import Spinner from '../spinner/Spinner.vue';
import { fieldButton, standaloneButton } from './classes';

/**
 * A `DatePicker` icon button, named by `label`: the calendar button or the clear button. At the end
 * of a field it is `Input`'s own clear button; `standalone` is a box of the field's height beside it.
 */
const props = defineProps<{
  icon: 'calendar' | 'clear';
  label: string;
  size: 'sm' | 'md' | 'lg';
  standalone?: boolean;
  disabled?: boolean;
  loading?: boolean;
}>();

const eldra = useEldraScope();
const buttonClass = computed(() =>
  props.standalone ? standaloneButton(props.size, props.disabled) : fieldButton(props.size)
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
    <Spinner v-if="loading" />
    <!-- Tabler's outline icons at 1.125rem, stroke 1.75. Decorative: the button is named. -->
    <svg
      v-else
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
      <path v-for="d in icon === 'calendar' ? CALENDAR_PATHS : X_PATHS" :key="d" :d="d" />
    </svg>
  </button>
</template>
