import type { AddressField, AddressFieldsProps } from '../components/address-fields/types';
import type { FormMeta, FormOptions, GenericValidateFunction, RuleExpression } from 'vee-validate';
import type { AutocompleteProps } from '../components/autocomplete/types';
import type { CheckboxGroupProps, CheckboxProps } from '../components/checkbox/types';
import type { DatePickerProps, DateRangeValue, DateValue } from '../components/date-picker/types';
import type { FormLayoutProps } from '../components/form-layout/types';
import type { InputProps } from '../components/input/types';
import type { CurrencyInputProps } from '../components/currency-input/types';
import type { QuantityStepperProps } from '../components/quantity-stepper/types';
import type { RadioGroupProps } from '../components/radio/types';
import type { SearchBarProps } from '../components/search-bar/types';
import type { MultiSelectProps, SelectProps } from '../components/select/types';
import type { SwitchProps } from '../components/switch/types';
import type { TextareaProps } from '../components/textarea/types';
import type { UnitInputProps } from '../components/unit-input/types';
import type { VariantPickerProps } from '../components/variant-picker/types';

/**
 * A field's rules: vee-validate's own `RuleExpression`, or a list that mixes named rules (a string,
 * an object) with functions, run in order until one fails: `[{ required: true, max: 80 }, ownCheck]`.
 * A check no named rule expresses goes beside the named ones that way, and they still say whether
 * the field is required.
 */
export type FieldRules<TValue = unknown> =
  | RuleExpression<TValue>
  | ReadonlyArray<string | Record<string, unknown> | GenericValidateFunction<TValue>>;

/**
 * What every `Field*` adds to the agnostic component it wraps.
 *
 * `rules` is vee-validate's own `RuleExpression`: a rule string (`'required|email'`), an object
 * (`{ required: true, min: 3 }`), a validator function, or a typed schema (yup, or zod through
 * `@vee-validate/zod`). A string or an object names rules registered with `defineRule`; the kit's
 * own set is registered by `defineValidationRules()`. A `Form` carrying a `validationSchema` needs
 * none of it — the schema names the fields itself — so `rules` is for the per-field case.
 */
export interface FieldBinding<TValue = unknown> {
  /**
   * The control's own `name` — and, unless `path` overrides it, the field's path in the form's
   * values.
   *
   * The two are the same thing for every control whose `name` is the native form field name. They
   * are **not** for `VariantPicker`, whose `name` is the visible option name ("Size", "Colour") as
   * well as the radios' shared native name: there, `name` stays the legend and `path` says where
   * the value lives.
   */
  name: string;
  /**
   * The field's path in the form's values, when it should not be `name` — the key `initialValues`,
   * `validationSchema`, `apiErrors` and the `errors` slot prop all use.
   */
  path?: string;
  /**
   * Per-field rules. Leave it out when the `Form` carries a `validationSchema`.
   *
   * A string or an object that names `required` is what makes the field required: the
   * `FieldWrapper` around it shows its `*` and the control gets native `required` (and
   * `aria-required`), with no `required` prop. One that names `max` on a text field
   * (`FieldInput`, `FieldTextarea`, `FieldAutocomplete`) sets its `maxlength` too. A function or a
   * schema says neither; give the wrapper `required` then.
   */
  rules?: FieldRules<TValue>;
  /**
   * This field's own words for a kit rule, keyed by the rule's name
   * (`{ required: 'Enter your email address.' }`), over the app's `ruleRequired` and the rest.
   * A rule of your own answers with its own message and needs none.
   */
  ruleMessages?: Partial<Record<string, string>>;
  /** The name a rule message uses for this field ("Email address"), not a visible label. */
  label?: string;
  /**
   * Validates the field as soon as it is mounted **and shows the message at once**, without waiting
   * for a blur or a submit — for a form opened on values that are already known to be wrong (an
   * edit form over stored data). Default `false`.
   */
  validateOnMount?: boolean;
  /**
   * Validates the field when it loses focus, and shows or clears its message then. Default `true`.
   * `false` leaves validation to the submit (or to `validateOnValueUpdate`): a blur then only marks
   * the field touched.
   */
  validateOnBlur?: boolean;
  /**
   * Validates the field on every change of its value, so the message follows each change once the
   * field has been touched or the form submitted.
   *
   * The default depends on the control. **`false`** for a typed one (`FieldInput`, `FieldTextarea`,
   * `FieldCurrencyInput`, `FieldUnitInput`, `FieldSearchBar`, `FieldAutocomplete`): while the customer types, no
   * message appears and a message already showing stays as it is until the next blur or submit.
   * **`true`** for a choice (`FieldCheckbox`, `FieldCheckboxGroup`, `FieldRadioGroup`,
   * `FieldSwitch`, `FieldSelect`, `FieldMultiSelect`, `FieldVariantPicker`,
   * `FieldQuantityStepper`), where one click is the whole value.
   *
   * Read once, when the field is set up — it is vee-validate's own `useField` option.
   */
  validateOnValueUpdate?: boolean;
}

/**
 * Every `Field*` takes its component's own props, minus the ones it owns itself: `modelValue`
 * (vee-validate holds the value) and `invalid` / `error` (the field's own validation state). They
 * are `Omit`ted rather than ignored, so passing one is a compile error rather than a prop that
 * silently does nothing.
 */
/**
 * A control's own `required`, kept on its `Field*` so existing code still compiles and works.
 */
export interface DeprecatedRequired {
  /**
   * @deprecated Write it as a rule: `rules="required"` (or `{ required: true }`) makes the field
   * required, puts the `*` on the `FieldWrapper` and sets native `required`, with no prop. This
   * prop still works.
   */
  required?: boolean;
}

export type FieldInputProps = Omit<InputProps, 'modelValue' | 'invalid' | 'required'> &
  FieldBinding<string> &
  DeprecatedRequired;

/** The field's value is the text in the field, typed or written by a chosen suggestion. */
export type FieldAutocompleteProps = Omit<
  AutocompleteProps,
  'modelValue' | 'invalid' | 'required'
> &
  FieldBinding<string> &
  DeprecatedRequired;

export type FieldTextareaProps = Omit<TextareaProps, 'modelValue' | 'invalid' | 'required'> &
  FieldBinding<string> &
  DeprecatedRequired;

/** `number | null`, not a string: a rule compares numbers and the form submits one. */
export type FieldUnitInputProps = Omit<UnitInputProps, 'modelValue' | 'invalid' | 'required'> &
  FieldBinding<number | null> &
  DeprecatedRequired;

/** The same value as `FieldUnitInput`'s, for the money field. */
export type FieldCurrencyInputProps = Omit<
  CurrencyInputProps,
  'modelValue' | 'invalid' | 'required'
> &
  FieldBinding<number | null> &
  DeprecatedRequired;

export type FieldCheckboxProps = Omit<CheckboxProps, 'modelValue' | 'invalid' | 'required'> &
  FieldBinding<boolean> &
  DeprecatedRequired;

export type FieldCheckboxGroupProps = Omit<CheckboxGroupProps, 'modelValue' | 'error'> &
  FieldBinding<string[]>;

export type FieldRadioGroupProps = Omit<RadioGroupProps, 'modelValue' | 'error' | 'required'> &
  FieldBinding<string> &
  DeprecatedRequired;

export type FieldSwitchProps = Omit<SwitchProps, 'modelValue'> & FieldBinding<boolean>;

/** A date, or in `range` mode `[start, end]`; `null` is an empty field. */
export type FieldDatePickerProps = Omit<DatePickerProps, 'modelValue' | 'invalid' | 'required'> &
  FieldBinding<DateValue | DateRangeValue | null> &
  DeprecatedRequired;

export type FieldSelectProps = Omit<SelectProps, 'modelValue' | 'invalid' | 'required'> &
  FieldBinding<string> &
  DeprecatedRequired;

export type FieldMultiSelectProps = Omit<MultiSelectProps, 'modelValue' | 'invalid' | 'required'> &
  FieldBinding<string[]> &
  DeprecatedRequired;

export type FieldQuantityStepperProps = Omit<QuantityStepperProps, 'modelValue' | 'error'> &
  FieldBinding<number>;

export type FieldVariantPickerProps = Omit<VariantPickerProps, 'modelValue'> & FieldBinding<string>;

/**
 * `SearchBar`'s own `label` is the field's accessible name and `FieldBinding`'s is the name rule
 * messages use — the same string in practice, so the one prop serves both here: it is handed to
 * `useField` *and* forwarded to the control.
 */
export type FieldSearchBarProps = Omit<SearchBarProps, 'modelValue'> & FieldBinding<string>;

/** The values a `Form` holds, keyed by each field's `name`. */
export type FormValues = Record<string, unknown>;

/**
 * A form-level validation schema, exactly as `useForm` takes it: vee-validate's own rule map
 * (`{ email: 'required|email' }`) or a typed schema (yup, or zod through `@vee-validate/zod`).
 */
export type FormValidationSchema = FormOptions<FormValues>['validationSchema'];

/**
 * Everything `FormLayout` takes except `focusOnInvalid`: a `Form` owns where focus lands on a
 * failed submit (it has to, because on the first attempt nothing is marked invalid yet), so it
 * turns the layout's own focus move off rather than letting a caller ask for two of them.
 */
export interface FormProps extends Omit<FormLayoutProps, 'focusOnInvalid'> {
  /**
   * Whether a refused submit moves focus to the first field in error. Default `true`. `false`
   * leaves the move to the `invalid` handler, for a form that sends focus to its own summary.
   * (Not `FormLayout`'s prop of the same name, which the `Form` always turns off: see
   * `focusFirstInvalid` in `Form.vue`.)
   */
  focusOnInvalid?: boolean;
  /**
   * Whether a refused submit lists the fields in error in a summary above them. Default `true`.
   * The spec asks it of a long form; a one-field form (a sign-up, a code field) says it all under
   * its field, so `false` there.
   */
  summary?: boolean;
  /**
   * The server's messages about the form as a whole, a refusal that names no field (the service is
   * down, a spam check failed). Shown in the summary box above the fields whenever there are any,
   * whatever `summary` says; a message about a field goes in `apiErrors`.
   */
  formErrors?: string[];
  /** The values the form starts with, keyed by each field's path (its `path`, else its `name`). */
  initialValues?: FormValues;
  /** A form-level schema. Fields then need no `rules` of their own. */
  validationSchema?: FormValidationSchema;
  /**
   * Field errors from the server, keyed by each field's path (its `path`, else its `name`). Applied
   * with `setErrors`, and each one is dropped again the moment its own field changes.
   */
  apiErrors?: Record<string, string>;
  /**
   * Announced in the form's polite live region once a submit has passed validation. It is never
   * visible: the visible confirmation — replacing the form, or navigating — stays the page's job.
   * `statusMessage` wins over it when both are set.
   */
  successMessage?: string;
}

/** What the default slot receives, so a `FieldWrapper` can show the message itself. */
export interface FormSlotProps {
  /**
   * The errors that should currently be **shown**, keyed by each field's path (its `path`, else its
   * `name`): a field's message appears here once that field has been touched, the form has been
   * submitted, or the server sent one — the same gate each `Field*` applies to its own `invalid`
   * state.
   */
  errors: Record<string, string>;
  /** The form's current values. */
  values: FormValues;
  /** vee-validate's form-level meta: `touched`, `dirty`, `valid`, `pending`. */
  meta: FormMeta<FormValues>;
  /** True between a valid submit and the end of the submit handler. */
  isSubmitting: boolean;
  /** How many times the form has been submitted. `0` before the first attempt. */
  submitCount: number;
}

/**
 * `AddressFields` bound to a form: four fields at four paths of the form (`names`, by default
 * `country`, `street`, `postcode` and `city`), each with its own `rules` and `ruleMessages`. The
 * values are the form's, so there are no models; each field's message is the form's, so there is
 * no `errors`; and whether a field is required is its rules', so there is no `required`.
 */
export interface FieldAddressFieldsProps extends Omit<
  AddressFieldsProps,
  'country' | 'street' | 'postcode' | 'city' | 'errors' | 'required'
> {
  /** Each field's rules, as a `Field*`'s `rules`: `{ street: 'required|max:255' }`. */
  rules?: Partial<Record<AddressField, FieldRules<string>>>;
  /** Each field's own wording for its rules, as a `Field*`'s `ruleMessages`. */
  ruleMessages?: Partial<Record<AddressField, Partial<Record<string, string>>>>;
}
