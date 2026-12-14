<script setup lang="ts">
/**
 * `Textarea` bound to a vee-validate field. The counter, `maxLength`, `hardLimit` and `minHeight`
 * are forwarded untouched; the value, `invalid` and the blur are this component's.
 */
import Textarea from '../components/textarea/Textarea.vue';
import type { FieldTextareaProps } from './types';
import {
  FIELD_ONLY,
  FIELD_VALIDATION_DEFAULTS,
  useControlProps,
  useFieldControl,
} from './useFieldControl';

// Vue casts an absent boolean prop to `false`, which would override the control's own default (or
// the `FieldWrapper`'s `required`), so each is left `undefined` and the control decides.
const props = withDefaults(defineProps<FieldTextareaProps>(), {
  ...FIELD_VALIDATION_DEFAULTS,
  hardLimit: undefined,
  required: undefined,
});

const { model, invalid, id, onBlur } = useFieldControl<string>(props, { empty: '' });

const control = useControlProps(props, FIELD_ONLY);
</script>

<template>
  <Textarea v-bind="control" :id="id" v-model="model" :invalid="invalid" @blur="onBlur">
    <template v-for="(_, slotName) in $slots" #[slotName]="scope">
      <slot :name="slotName" v-bind="scope ?? {}" />
    </template>
  </Textarea>
</template>
