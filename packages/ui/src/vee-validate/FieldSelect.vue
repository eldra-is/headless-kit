<script setup lang="ts">
/**
 * `Select` bound to a vee-validate field. The hidden native `<select>` still carries `name`, so the
 * form posts the same value with or without scripting.
 */
import Select from '../components/select/Select.vue';
import type { FieldSelectProps } from './types';
import {
  FIELD_CHOICE_VALIDATION_DEFAULTS,
  FIELD_ONLY,
  useControlProps,
  useFieldControl,
} from './useFieldControl';

// Vue casts an absent boolean prop to `false`, which would override the control's own default (or
// the `FieldWrapper`'s `required`), so each is left `undefined` and the control decides.
const props = withDefaults(defineProps<FieldSelectProps>(), {
  ...FIELD_CHOICE_VALIDATION_DEFAULTS,
  searchable: undefined,
  required: undefined,
  teleport: undefined,
});

const { model, invalid, id, onBlur, required } = useFieldControl<string>(props, { empty: '' });

const control = useControlProps(props, FIELD_ONLY);
</script>

<template>
  <Select
    v-bind="control"
    :id="id"
    v-model="model"
    :required="required"
    :invalid="invalid"
    @blur="onBlur"
  >
    <template v-for="(_, slotName) in $slots" #[slotName]="scope">
      <slot :name="slotName" v-bind="scope ?? {}" />
    </template>
  </Select>
</template>
