<script setup lang="ts">
/**
 * `DatePicker` bound to a vee-validate field. Text the picker cannot read (or finds out of bounds)
 * keeps the old value in the model, so it is reported here and refused before the field's `rules`
 * run: without that the form would submit the date that was there before the typing.
 *
 * Validates on each change by default (`FIELD_CHOICE_VALIDATION_DEFAULTS`): the value is written
 * only for a whole date, never per keystroke, so a date picked in the calendar clears its error at
 * once, with no blur to follow it.
 *
 * A range with no date in it is written to the field as `null`, so `required` sees it as empty. A
 * partial range (`[start, null]`) is a value: a rule of the consumer's own must refuse it.
 */
import { computed, ref } from 'vue';
import DatePicker from '../components/date-picker/DatePicker.vue';
import type { DateRangeValue, DateValue } from '../components/date-picker/types';
import { useMessages } from '../composables/useMessages';
import type { FieldDatePickerProps } from './types';
import {
  FIELD_CHOICE_VALIDATION_DEFAULTS,
  FIELD_ONLY,
  useControlProps,
  useFieldControl,
} from './useFieldControl';

// Vue casts an absent boolean prop to `false`, which would override `DatePicker`'s own `true`
// defaults (`autoApply`, `teleport`) and the wrapper's `required`, so each is restated.
const props = withDefaults(defineProps<FieldDatePickerProps>(), {
  ...FIELD_CHOICE_VALIDATION_DEFAULTS,
  autoApply: true,
  teleport: true,
  required: undefined,
});

const m = useMessages(() => props.messages);
const picker = ref<InstanceType<typeof DatePicker> | null>(null);
const textInvalid = ref(false);

const {
  model: fieldModel,
  invalid,
  id,
  onBlur,
  revalidate,
} = useFieldControl<DateValue | DateRangeValue | null>(props, {
  empty: null,
  unreadable: () => {
    if (!textInvalid.value) return undefined;
    return picker.value?.invalidReason === 'range'
      ? m.value.datePickerOutOfRange
      : m.value.datePickerInvalid;
  },
  onReset: () => picker.value?.reset(),
});

const model = computed<DateValue | DateRangeValue | null>({
  get: () => fieldModel.value,
  set: (next) => {
    fieldModel.value =
      Array.isArray(next) && next.every((end) => end === null || end === undefined) ? null : next;
  },
});

function onTextInvalid(value: boolean): void {
  textInvalid.value = value;
  if (!value && invalid.value) revalidate();
}

const control = useControlProps(props, FIELD_ONLY);
</script>

<template>
  <DatePicker
    v-bind="control"
    :id="id"
    ref="picker"
    v-model="model"
    :invalid="invalid"
    @text-invalid="onTextInvalid"
    @blur="onBlur"
  >
    <template v-for="(_, slotName) in $slots" #[slotName]="scope">
      <slot :name="slotName" v-bind="scope ?? {}" />
    </template>
  </DatePicker>
</template>
