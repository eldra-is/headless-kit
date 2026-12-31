<script setup lang="ts">
import { computed, inject, nextTick, ref } from 'vue';
import { useControllableModel } from '../../composables/useControllableModel';
import { useEldraScope } from '../../composables/useEldraScope';
import { SELECTED_FORCED_COLORS } from '../../utils/forcedColors';
import { useUiId } from '../../utils/id';
import { FIELD_KEY } from '../field-wrapper/context';
import { ICON_STROKE_WIDTH } from '../icon/sizes';
import { INPUT } from '../radio/recipes';
import type { SegmentedControlOption, SegmentedControlProps, SegmentedControlSize } from './types';

const props = withDefaults(defineProps<SegmentedControlProps>(), {
  modelValue: undefined,
  name: undefined,
  size: 'md',
  fill: false,
  iconOnly: false,
  disabled: false,
  classes: undefined,
});

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const eldra = useEldraScope();
const field = inject(FIELD_KEY, null);
const groupName = useUiId('segmented-control', () => props.name);
const model = useControllableModel<string>(props, emit, () => '');
const inputs = ref<HTMLInputElement[]>([]);

async function select(value: string): Promise<void> {
  model.value = value;
  await nextTick();
  // The browser has already checked the clicked radio; a parent that refused the value needs it undone.
  for (const input of inputs.value) input.checked = input.value === model.value;
}

const isDisabled = (option: SegmentedControlOption) => props.disabled || !!option.disabled;
const showsIconAlone = (option: SegmentedControlOption) => props.iconOnly && !!option.icon;

const ROOT =
  'eldra:isolate eldra:flex eldra:max-w-full eldra:gap-0.5 eldra:rounded-md eldra:border eldra:bg-background eldra:p-0.5';
const ROOT_SIZE: Record<SegmentedControlSize, string> = {
  sm: 'eldra:control-h-sm',
  md: 'eldra:control-h',
};

const rootClass = computed(() => [
  ROOT,
  ROOT_SIZE[props.size],
  props.fill ? 'eldra:w-full' : 'eldra:w-fit',
  props.disabled ? 'eldra:border-border' : 'eldra:border-border-strong',
]);

const OPTION =
  'eldra:relative eldra:flex eldra:min-w-0 eldra:items-center eldra:justify-center eldra:rounded-sm ' +
  'eldra:eldra-focus eldra:eldra-focus-proxy eldra:has-[:focus-visible]:z-1';
const OPTION_SIZE: Record<SegmentedControlSize, string> = {
  sm: 'eldra:gap-1.5 eldra:text-button-sm',
  md: 'eldra:gap-2 eldra:text-button-md',
};
const PADDING: Record<SegmentedControlSize, string> = { sm: 'eldra:px-3', md: 'eldra:px-4' };
const ICON_ALONE_PADDING: Record<SegmentedControlSize, string> = {
  sm: 'eldra:px-1.5',
  md: 'eldra:px-2',
};

const UNSELECTED =
  'eldra:text-muted eldra:hover:text-text eldra:hover:bg-[color-mix(in_oklab,var(--eldra-color-text),transparent_94%)]';
const SELECTED = 'eldra:bg-primary eldra:text-primary-contrast';
const DISABLED = 'eldra:text-muted/60';
const DISABLED_SELECTED = 'eldra:bg-surface-strong eldra:text-muted';

function stateClass(option: SegmentedControlOption) {
  const disabled = isDisabled(option);
  if (option.value !== model.value) return disabled ? DISABLED : UNSELECTED;
  return [disabled ? DISABLED_SELECTED : SELECTED, SELECTED_FORCED_COLORS];
}

function optionClass(option: SegmentedControlOption) {
  return [
    OPTION,
    OPTION_SIZE[props.size],
    (showsIconAlone(option) ? ICON_ALONE_PADDING : PADDING)[props.size],
    props.fill && 'eldra:flex-1',
    stateClass(option),
    props.classes?.option,
  ];
}

const ICON_SIZE: Record<SegmentedControlSize, string> = {
  sm: 'eldra:size-4',
  md: 'eldra:size-5',
};
const iconClass = computed(() => ['eldra:shrink-0', ICON_SIZE[props.size], props.classes?.icon]);

function labelClass(option: SegmentedControlOption) {
  return [showsIconAlone(option) ? 'eldra:sr-only' : 'eldra:truncate', props.classes?.label];
}
</script>

<template>
  <div
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    role="radiogroup"
    :aria-label="ariaLabel"
    :aria-describedby="field?.describedBy"
    :class="rootClass"
  >
    <label
      v-for="option in options"
      :key="option.value"
      data-part="option"
      :class="optionClass(option)"
    >
      <input
        ref="inputs"
        :class="INPUT"
        type="radio"
        :name="groupName"
        :value="option.value"
        :checked="option.value === model"
        :disabled="isDisabled(option)"
        @change="select(option.value)"
      />
      <component
        :is="option.icon"
        v-if="option.icon"
        data-part="icon"
        :class="iconClass"
        :stroke-width="ICON_STROKE_WIDTH"
        aria-hidden="true"
        focusable="false"
      />
      <span data-part="label" :class="labelClass(option)">{{ option.label }}</span>
    </label>
  </div>
</template>
