<script setup lang="ts">
/**
 * `DatePicker` bound to a vee-validate field. Text the picker cannot read (or finds out of bounds)
 * keeps the old value in the model, so it is reported here and refused before the field's `rules`
 * run: without that the form would submit the date that was there before the typing.
 *
 * Validates on each change by default (`FIELD_CHOICE_VALIDATION_DEFAULTS`): the value is written
 * only for a whole date, never per keystroke, so a date picked in the calendar clears its error at
 * once, with no blur to follow it.
 */
import { ref } from 'vue';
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

const props = withDefaults(defineProps<FieldDatePickerProps>(), FIELD_CHOICE_VALIDATION_DEFAULTS);

const m = useMessages(() => props.messages);
const textInvalid = ref(false);

const { model, invalid, id, onBlur } = useFieldControl<DateValue | DateRangeValue | null>(props, {
  empty: null,
  unreadable: () => (textInvalid.value ? m.value.datePickerInvalid : undefined),
});

const control = useControlProps(props, FIELD_ONLY);
</script>

<template>
  <DatePicker
    v-bind="control"
    :id="id"
    v-model="model"
    :invalid="invalid"
    @text-invalid="textInvalid = $event"
    @blur="onBlur"
  />
</template>
