<script setup lang="ts">
import { computed } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import type { ProgressBarProps, ProgressBarTone } from './types';

const eldra = useEldraScope();

const props = withDefaults(defineProps<ProgressBarProps>(), {
  max: 100,
  valueText: undefined,
  tone: 'primary',
  classes: undefined,
});

const TONE_CLASS: Record<ProgressBarTone, string> = {
  primary: 'eldra:bg-primary',
  success: 'eldra:bg-success',
  warning: 'eldra:bg-warning',
  danger: 'eldra:bg-danger',
};

// `|| 0` also takes NaN, such as 0/0 before the data has loaded.
const usableMax = computed(() => Math.max(0, props.max || 0));
const current = computed(() => Math.min(usableMax.value, Math.max(0, props.value || 0)));
const percent = computed(() => (usableMax.value > 0 ? (current.value / usableMax.value) * 100 : 0));

// Forced colours drop both backgrounds, so the track gets an outline and the fill a system colour.
const rootClass =
  'eldra:h-1.5 eldra:w-full eldra:overflow-hidden eldra:rounded-full eldra:bg-surface-strong eldra:forced-colors:outline';
const fillClass = computed(() => [
  'eldra:h-full eldra:rounded-full eldra:transition-[width] eldra:duration-base eldra:ease-out eldra:motion-reduce:transition-none eldra:forced-colors:bg-[Highlight]',
  TONE_CLASS[props.tone],
  props.classes?.fill,
]);
</script>

<template>
  <div
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="rootClass"
    role="progressbar"
    :aria-label="ariaLabel"
    :aria-valuenow="current"
    aria-valuemin="0"
    :aria-valuemax="usableMax"
    :aria-valuetext="valueText"
  >
    <div data-part="fill" :class="fillClass" :style="{ width: `${percent}%` }" />
  </div>
</template>
