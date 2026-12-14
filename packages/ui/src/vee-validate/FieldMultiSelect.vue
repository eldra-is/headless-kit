<script setup lang="ts">
/**
 * `MultiSelect` bound to a **string array** field.
 *
 * The empty selection is a module-level array rather than a fresh `[]` per read: a new identity on
 * every render would restart the control's own watchers for no reason.
 */
import MultiSelect from '../components/select/MultiSelect.vue';
import type { FieldMultiSelectProps } from './types';
import {
  FIELD_CHOICE_VALIDATION_DEFAULTS,
  FIELD_ONLY,
  useControlProps,
  useFieldControl,
} from './useFieldControl';

/** Module-level, so an empty selection is the same array identity on every render. */
const EMPTY: string[] = [];

// Vue casts an absent boolean prop to `false`, which would override the control's own default (or
// the `FieldWrapper`'s `required`), so each is left `undefined` and the control decides.
const props = withDefaults(defineProps<FieldMultiSelectProps>(), {
  ...FIELD_CHOICE_VALIDATION_DEFAULTS,
  searchable: undefined,
  required: undefined,
  teleport: undefined,
  showTags: undefined,
  selectAll: undefined,
});

const { model, invalid, id, onBlur, required } = useFieldControl<string[]>(props, {
  empty: EMPTY,
});

const control = useControlProps(props, FIELD_ONLY);
</script>

<template>
  <MultiSelect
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
  </MultiSelect>
</template>
