<script setup lang="ts">
/**
 * One field of a saved data type, as the control its type takes, inside a `Form`: a text field, a
 * text area, a number field (a decimal comma is fine), radios or a select past six options,
 * checkboxes, a date picker or one box. A private field says so beside its label.
 *
 * A `locked` field is shown and never edited, and is no field of the form at all, so its value can
 * never be sent: `hidden` holds a private value read without a recent sign-in, `unset` is a private
 * field with nothing in it that only a recent sign-in may fill.
 */
import { computed } from 'vue';
import { FieldWrapper } from '@eldrajs/ui';
import {
  FieldCheckbox,
  FieldCheckboxGroup,
  FieldDatePicker,
  FieldInput,
  FieldRadioGroup,
  FieldSelect,
  FieldTextarea,
} from '@eldrajs/ui/vee-validate';
import type { FieldChecks } from '../../../app/utils/fieldRules';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import type { DataField } from '../../../app/storefront/dataTypes';
import { RADIO_OPTION_LIMIT } from './dataRules';

const props = defineProps<{
  field: DataField;
  /** The field's path in the form. */
  name: string;
  rules?: FieldChecks;
  /** The field's own wording for each rule (the platform's reasons). */
  ruleMessages?: Record<string, string>;
  error?: string;
  locked?: 'hidden' | 'unset' | null;
}>();

const { t } = useI18n();

const options = computed(() =>
  props.field.options.map((option) => ({ value: option.key, label: option.label }))
);
const asRadios = computed(
  () => props.field.type === 'SINGLE_CHOICE' && options.value.length <= RADIO_OPTION_LIMIT
);
const isGroup = computed(() => asRadios.value || props.field.type === 'MULTIPLE_CHOICE');
const isNumber = computed(() => props.field.type === 'NUMBER' || props.field.type === 'DECIMAL');
// The numeric keypads have no minus sign, so a field that takes a negative gets the full keyboard.
const inputmode = computed(() => {
  if (props.field.min === undefined || props.field.min < 0) return undefined;
  return props.field.type === 'NUMBER' ? 'numeric' : 'decimal';
});
</script>

<template>
  <div v-if="locked" class="grid gap-1" :data-data-field="field.key" data-data-field-locked>
    <p class="text-label text-text m-0">
      {{ field.label }}
      <span class="text-body-sm text-muted ms-2 inline-flex items-center gap-1 font-normal">
        <EldraIcon name="lock" size="sm" />{{ t('account.data.private') }}
      </span>
    </p>
    <p class="text-muted m-0">
      {{ locked === 'hidden' ? t('account.data.hiddenValue') : t('account.data.lockedValue') }}
    </p>
    <p v-if="error" class="text-body-sm text-danger m-0">{{ error }}</p>
  </div>

  <FieldWrapper
    v-else-if="field.type === 'YES_NO'"
    :help="field.help"
    :error="error"
    :data-data-field="field.key"
  >
    <FieldCheckbox :name="name" :rules="rules" :rule-messages="ruleMessages">
      {{ field.label }}
      <span
        v-if="field.sensitive"
        class="text-body-sm text-muted ms-2 inline-flex items-center gap-1"
        data-data-field-private
      >
        <EldraIcon name="lock" size="sm" />{{ t('account.data.private') }}
      </span>
    </FieldCheckbox>
  </FieldWrapper>

  <FieldWrapper
    v-else
    :group="isGroup"
    :label="field.label"
    :help="field.help"
    :error="error"
    :data-data-field="field.key"
  >
    <template v-if="field.sensitive" #labelSuffix>
      <span
        class="text-body-sm text-muted ms-2 inline-flex items-center gap-1 font-normal"
        data-data-field-private
      >
        <EldraIcon name="lock" size="sm" />{{ t('account.data.private') }}
      </span>
    </template>

    <FieldInput
      v-if="field.type === 'TEXT'"
      :name="name"
      :rules="rules"
      :rule-messages="ruleMessages"
    />
    <FieldTextarea
      v-else-if="field.type === 'LONG_TEXT'"
      :name="name"
      :rules="rules"
      :rule-messages="ruleMessages"
    />
    <FieldInput
      v-else-if="isNumber"
      :name="name"
      :rules="rules"
      :rule-messages="ruleMessages"
      :inputmode="inputmode"
    />
    <FieldRadioGroup
      v-else-if="asRadios"
      :name="name"
      :rules="rules"
      :rule-messages="ruleMessages"
      :options="options"
    />
    <FieldSelect
      v-else-if="field.type === 'SINGLE_CHOICE'"
      :name="name"
      :rules="rules"
      :rule-messages="ruleMessages"
      :options="options"
      :placeholder="t('account.data.choose')"
      :clearable="!field.required"
    />
    <!-- The wrapper's legend names the group, so the group's own is left empty and unseen. -->
    <FieldCheckboxGroup
      v-else-if="field.type === 'MULTIPLE_CHOICE'"
      :name="name"
      :rules="rules"
      :rule-messages="ruleMessages"
      :options="options"
      legend=""
      :classes="{ legend: 'sr-only' }"
    />
    <FieldDatePicker
      v-else-if="field.type === 'DATE'"
      :name="name"
      :rules="rules"
      :rule-messages="ruleMessages"
      value-format="iso"
      :clearable="!field.required"
    />
  </FieldWrapper>
</template>
