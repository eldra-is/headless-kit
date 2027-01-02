<script setup lang="ts">
/** The package's picker as a field of the form that starts on `start`, also when that is nothing: its own
 *  field starts on the first choice that can be bought. */
import { VariantPicker, type VariantPickerOption } from '@eldrajs/ui';
import { useFieldControl } from '@eldrajs/ui/vee-validate';

const props = defineProps<{
  path: string;
  name: string;
  legend: string;
  type: 'pills' | 'swatches';
  options: VariantPickerOption[];
  start: string;
  rules?: string;
  ruleMessages?: Record<string, string>;
  classes?: Record<string, string>;
}>();
const emit = defineEmits<{ choose: [value: string] }>();
const { model, onBlur } = useFieldControl<string>(props, {
  empty: '',
  initialValue: props.start,
  hasIdProp: false,
});
function choose(value: string | undefined): void {
  model.value = value ?? '';
  emit('choose', model.value);
}
</script>

<template>
  <VariantPicker
    :model-value="model"
    :name="name"
    :legend="legend"
    :type="type"
    :options="options"
    :classes="classes"
    @update:model-value="choose"
    @focusout="onBlur"
  />
</template>
