<script setup lang="ts">
/**
 * The form for one entry of a saved data type: a name for a type kept many times, then one control
 * per field (`DataFieldControl`), checked in the browser by the platform's own rules
 * (`./dataRules.ts`), and the platform's refusals (`serverErrors`, field key to reason) under their
 * fields.
 *
 * What it emits is what the platform should change. A new entry sends every value given. A change
 * sends only the fields the shopper changed, `null` for one emptied, so a field left out keeps what
 * it holds. A private value read without a recent sign-in, or any private field while the sign-in
 * is old (`revealed` false), is shown and never a field of the form, so it is never sent: sending
 * it back would blank it (docs/my-account.md, Saved data).
 *
 * Setting a private value asks for consent: the platform's own sentence (`consent.text`, never a
 * theme text) beside an unticked box, which must be ticked to save; the save then carries the
 * notice's version. With no notice to show, nothing private can be saved and the form says so. A
 * new notice (the wording changed while the form was open) unticks the box and keeps every value
 * typed: consent is only proof when it was given to the wording on record.
 *
 * Each field's constraints are its `rules` (`./dataRules.ts`), so a field is checked when it is left
 * and on submit, and each rule is worded with the platform's reason (`ruleMessages`), so a refusal
 * reads the same whether the browser or the platform made it.
 *
 * It reads its starting values once, so a parent re-keys it (`:key`) when `entry` or `revealed`
 * changes.
 */
import { computed, ref, watch } from 'vue';
import { Button, FieldWrapper, formatNumber, localeSeparators } from '@eldrajs/ui';
import { FieldCheckbox, FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useI18n } from 'vue-i18n';
import { useFormatLocale } from '../../../app/composables/useRegionalFormat';
import type {
  ConsentNotice,
  DataEntry,
  DataEntryInput,
  DataEntryValue,
  DataField,
  DataType,
} from '../../../app/storefront/dataTypes';
import DataFieldControl from './DataFieldControl.vue';
import {
  LABEL_MAX,
  TEXT_LIMITS,
  dataFieldMessages,
  dataFieldRules,
  entryValueOf,
  formValueOf,
  labelMessages,
  labelRules,
  labelValueOf,
  reasonKey,
  sameEntryValue,
  type DataFormValue,
} from './dataRules';

const props = withDefaults(
  defineProps<{
    type: DataType;
    entry?: DataEntry | null;
    /** Whether the sign-in is recent enough to show and set private values. */
    revealed: boolean;
    consent: ConsentNotice | null;
    /** The platform's refusal: field key (or `label`) to its reason. */
    serverErrors?: Record<string, string>;
    busy?: boolean;
  }>(),
  { entry: null, serverErrors: undefined, busy: false }
);

const emit = defineEmits<{ submit: [input: DataEntryInput]; cancel: [] }>();

const { t, te } = useI18n();
const formatLocale = useFormatLocale();

const LABEL = 'label';
const CONSENT = 'consent';
const pathOf = (key: string): string => `field-${key}`;

const many = computed(() => props.type.entries === 'MANY');
const fieldByKey = computed(() => new Map(props.type.fields.map((field) => [field.key, field])));

/** Why a field is shown and not edited, or `null` for a field of the form. */
const locks = computed(() => {
  const out = new Map<string, 'hidden' | 'unset' | null>();
  for (const field of props.type.fields) {
    const held = props.entry?.values[field.key];
    if (held?.hidden) out.set(field.key, 'hidden');
    else if (field.sensitive && !props.revealed) out.set(field.key, held ? 'hidden' : 'unset');
    else out.set(field.key, null);
  }
  return out;
});
const editable = computed(() =>
  props.type.fields.filter((field) => locks.value.get(field.key) === null)
);

// Read once: the form starts on these, and a change is measured against them.
const decimal = localeSeparators(formatLocale.value).decimal;
const initialValues: FormValues = { [LABEL]: props.entry?.label ?? '' };
const stored = new Map<string, DataEntryValue>();
for (const field of editable.value) {
  const start = formValueOf(field, props.entry?.values[field.key], decimal);
  initialValues[pathOf(field.key)] = start;
  stored.set(field.key, entryValueOf(field, start));
}

function bound(field: DataField, value: number | undefined): string {
  if (value === undefined) return '';
  return field.type === 'NUMBER' || field.type === 'DECIMAL'
    ? formatNumber(value, { locale: formatLocale.value, maxFraction: 20 })
    : String(value);
}

function reasonMessage(field: DataField, reason: string): string {
  if (reason === 'WRONG_TYPE' && field.type === 'NUMBER') {
    return t('account.data.errors.notAWholeNumber');
  }
  if (reason === 'WRONG_TYPE' && field.type === 'DECIMAL') {
    return t('account.data.errors.notANumber');
  }
  const key = `account.data.errors.${reasonKey(reason)}`;
  if (!te(key)) return t('account.data.errors.other');
  const ceiling =
    field.type === 'TEXT' || field.type === 'LONG_TEXT'
      ? Math.min(field.max ?? Infinity, TEXT_LIMITS[field.type])
      : field.max;
  return t(key, { min: bound(field, field.min), max: bound(field, ceiling) });
}

function labelMessage(reason: string): string {
  const key = `account.data.labelErrors.${reasonKey(reason)}`;
  return te(key) ? t(key, { max: LABEL_MAX }) : t('account.data.errors.other');
}

const rules = computed(
  () =>
    new Map(
      props.type.fields.map((field) => [
        field.key,
        dataFieldRules(field, (reason) => reasonMessage(field, reason)),
      ])
    )
);
const ruleMessages = computed(
  () =>
    new Map(
      props.type.fields.map((field) => [
        field.key,
        dataFieldMessages((reason) => reasonMessage(field, reason)),
      ])
    )
);
const labelRuleMessages = computed(() => labelMessages(labelMessage));
const consentMessages = computed(() => ({ required: t('account.data.consentRequired') }));

const formRef = ref<{
  form: { setFieldValue(path: string, value: unknown, shouldValidate?: boolean): void };
} | null>(null);
/** Another notice than the one the box was ticked under: untick it, keep everything else. */
watch(
  () => props.consent,
  (next, previous) => {
    // Not validated here: a check started now can settle after the next save's and clear the
    // message it set. The save validates the box itself.
    if (previous !== null && next !== previous)
      formRef.value?.form.setFieldValue(CONSENT, false, false);
  }
);

/** The platform's refusals, sorted by where they can be shown. */
const refusals = computed(() => {
  const form: Record<string, string> = {};
  const locked: Record<string, string> = {};
  let stray = false;
  for (const [key, reason] of Object.entries(props.serverErrors ?? {})) {
    const field = fieldByKey.value.get(key);
    // `label` names the entry's label unless a field of that name refused something it cannot.
    if (key === LABEL && many.value && (field === undefined || reason === 'LENGTH')) {
      form[LABEL] = labelMessage(reason);
    } else if (field === undefined) {
      stray = true;
    } else if (locks.value.get(key) === null) {
      form[pathOf(key)] = reasonMessage(field, reason);
    } else {
      locked[key] = reasonMessage(field, reason);
    }
  }
  return { form, locked, stray };
});

/**
 * An optional private box left unticked on a new entry: no answer, so it is not sent and asks for no
 * consent. A required one is sent as `false`, which the platform keeps as the answer it needs.
 */
function unansweredPrivateBox(field: DataField, value: DataEntryValue): boolean {
  return field.type === 'YES_NO' && field.sensitive && !field.required && value === false;
}

/** The values the platform should change, from what the form holds. */
function changedValues(values: FormValues): Record<string, DataEntryValue> {
  const out: Record<string, DataEntryValue> = {};
  for (const field of editable.value) {
    const next = entryValueOf(field, values[pathOf(field.key)] as DataFormValue);
    if (props.entry === null) {
      if (next !== null && !unansweredPrivateBox(field, next)) out[field.key] = next;
    } else if (!sameEntryValue(field, next, stored.get(field.key) ?? null)) {
      out[field.key] = next;
    }
  }
  return out;
}

function setsPrivate(values: Record<string, DataEntryValue>): boolean {
  return Object.entries(values).some(
    ([key, value]) => value !== null && fieldByKey.value.get(key)?.sensitive === true
  );
}

function needsConsent(values: FormValues): boolean {
  return setsPrivate(changedValues(values));
}

function onSubmit(values: FormValues): void {
  const changed = changedValues(values);
  const consented = setsPrivate(changed);
  if (consented && props.consent === null) return;
  const input: DataEntryInput = { values: changed };
  if (many.value) {
    const label = labelValueOf(values[LABEL]);
    if (props.entry === null || label !== (props.entry.label ?? '')) input.label = label;
  }
  if (consented && props.consent) input.consent = { noticeVersion: props.consent.version };
  emit('submit', input);
}
</script>

<template>
  <Form
    ref="formRef"
    :aria-label="type.name"
    :initial-values="initialValues"
    :api-errors="refusals.form"
    :submitting="busy"
    data-data-type-form
    @submit="onSubmit"
  >
    <template #default="{ errors, values }">
      <p v-if="refusals.stray" role="alert" class="text-danger m-0">
        {{ t('account.data.otherErrors') }}
      </p>

      <FieldWrapper
        v-if="many"
        :label="t('account.data.label')"
        :help="t('account.data.labelHelp')"
        :error="errors[LABEL]"
      >
        <FieldInput
          :name="LABEL"
          :rules="labelRules(true)"
          :rule-messages="labelRuleMessages"
          autocomplete="off"
        />
      </FieldWrapper>

      <DataFieldControl
        v-for="field in type.fields"
        :key="field.key"
        :field="field"
        :name="pathOf(field.key)"
        :rules="rules.get(field.key)"
        :rule-messages="ruleMessages.get(field.key)"
        :locked="locks.get(field.key)"
        :error="locks.get(field.key) ? refusals.locked[field.key] : errors[pathOf(field.key)]"
      />

      <template v-if="needsConsent(values)">
        <FieldWrapper v-if="consent" :error="errors[CONSENT]" data-data-consent>
          <FieldCheckbox :name="CONSENT" rules="required" :rule-messages="consentMessages">{{
            consent.text
          }}</FieldCheckbox>
        </FieldWrapper>
        <p v-else role="alert" class="text-danger m-0" data-data-consent-unavailable>
          {{ t('account.data.consentUnavailable') }}
        </p>
      </template>
    </template>

    <template #actions>
      <Button
        type="button"
        variant="ghost"
        :label="t('account.data.cancel')"
        @click="emit('cancel')"
      />
      <Button type="submit" variant="primary" :loading="busy" :label="t('account.data.save')" />
    </template>
  </Form>
</template>
