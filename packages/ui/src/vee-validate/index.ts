// The optional vee-validate entry (`@eldrajs/ui/vee-validate`): `Form`, the fifteen `Field*`
// controls and `FieldAddressFields`, four of them laid out as an address.
//
// This directory is the **only** place in the package that may import `vee-validate`. The root
// entry stays validation-agnostic — a `FieldWrapper` takes an `error` string and an `Input` takes
// `invalid`, from wherever the consumer's own validation comes from — so a store using zod, its
// framework's own form state, or no client-side validation at all never pays for a library it does
// not use. `src/__tests__/veeValidateIsolation.spec.ts` is what keeps that true: it imports the root
// entry with `vee-validate` mocked to throw, and reads the built `dist/index.js` for any mention
// of it.
//
// `vee-validate` is an optional peer (`^4.12`); installing it is what turns this entry on.

export { default as Form } from './Form.vue';

export { default as FieldAddressFields } from './FieldAddressFields.vue';
export { default as FieldAutocomplete } from './FieldAutocomplete.vue';
export { default as FieldCheckbox } from './FieldCheckbox.vue';
export { default as FieldCheckboxGroup } from './FieldCheckboxGroup.vue';
export { default as FieldCurrencyInput } from './FieldCurrencyInput.vue';
export { default as FieldDatePicker } from './FieldDatePicker.vue';
export { default as FieldInput } from './FieldInput.vue';
export { default as FieldMultiSelect } from './FieldMultiSelect.vue';
export { default as FieldQuantityStepper } from './FieldQuantityStepper.vue';
export { default as FieldRadioGroup } from './FieldRadioGroup.vue';
export { default as FieldSearchBar } from './FieldSearchBar.vue';
export { default as FieldSelect } from './FieldSelect.vue';
export { default as FieldSwitch } from './FieldSwitch.vue';
export { default as FieldTextarea } from './FieldTextarea.vue';
export { default as FieldUnitInput } from './FieldUnitInput.vue';
export { default as FieldVariantPicker } from './FieldVariantPicker.vue';

export { API_ERRORS_KEY } from './context';

/**
 * The kit's validation rules, `@vee-validate/rules`' names and parameters written here:
 * `defineValidationRules()` registers them, once, where the app starts. A failed rule answers with a
 * token that every `Field*` and `Form` turns into the message in its own locale; `ruleMessage` does
 * the same for code of your own reading vee-validate's errors directly.
 */
export { defineValidationRules } from './defineRules';
export {
  ruleMessage,
  rulesMaxLength,
  rulesRequire,
  VALIDATION_RULES,
  type RuleMessages,
  type RuleValidator,
  type ValidationRuleName,
} from './rules';

export type {
  FieldAddressFieldsProps,
  FieldAutocompleteProps,
  FieldBinding,
  FieldCheckboxGroupProps,
  FieldCheckboxProps,
  FieldCurrencyInputProps,
  FieldDatePickerProps,
  FieldInputProps,
  FieldMultiSelectProps,
  DeprecatedRequired,
  FieldRules,
  FieldQuantityStepperProps,
  FieldRadioGroupProps,
  FieldSearchBarProps,
  FieldSelectProps,
  FieldSwitchProps,
  FieldTextareaProps,
  FieldUnitInputProps,
  FieldVariantPickerProps,
  FormProps,
  FormSlotProps,
  FormValidationSchema,
  FormValues,
} from './types';

/**
 * The building block the fifteen `Field*` components are made of, exported so a consumer wrapping a
 * control this package does not ship — or one of its own — binds it the same way: the value, the
 * message shown at the field's own moments (blur, submit, and the two opt-in ones), the `id` the
 * error summary links to, and the server error that clears when the value changes.
 *
 * `FIELD_ONLY` comes with it: the prop names a `Field*` keeps for itself and must **not** forward
 * to the control it wraps (`path`, `rules`, `label`, `id` and the three in
 * `FIELD_VALIDATION_PROPS`). Without it a consumer writing their own wrapper has to rediscover the
 * list by reading this package's source. `FIELD_VALIDATION_DEFAULTS` (a typed control) or
 * `FIELD_CHOICE_VALIDATION_DEFAULTS` (a choice control) is what to hand `withDefaults`, so that
 * wrapper's `validateOnBlur` defaults to `true` like every `Field*`'s.
 */
export {
  FIELD_CHOICE_VALIDATION_DEFAULTS,
  FIELD_ONLY,
  FIELD_VALIDATION_DEFAULTS,
  FIELD_VALIDATION_PROPS,
  useFieldControl,
  type UseFieldControlOptions,
  type UseFieldControlReturn,
} from './useFieldControl';
