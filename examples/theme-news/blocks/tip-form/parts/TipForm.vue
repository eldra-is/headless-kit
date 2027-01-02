<script setup lang="ts">
/**
 * The form itself, drawn from its definition in Studio. What is wrong is said over the form, as links
 * to the fields, and at each field; nothing a reader has typed is lost when sending fails.
 */
import { computed, nextTick, ref, toRef } from 'vue';
import { Button, FieldWrapper, Link } from '@eldrajs/ui';
import {
  FieldCheckbox,
  FieldDatePicker,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  Form,
  type FormValues,
} from '@eldrajs/ui/vee-validate';
import { useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import FormHoneypot from '../../../app/components/FormHoneypot.vue';
import { useForms } from '../../../app/composables/useForms';
import { useFormatLocale } from '../../../app/composables/useRegionalFormat';
import { useFormSpam } from '../../../app/composables/useFormSpam';
import { useUiId } from '../../../app/composables/useUiId';
import type {
  StorefrontFormField,
  StorefrontFormSubmitResult,
} from '../../../app/storefront/formTypes';
import { isInternalHref, safeHref } from '../../../app/utils/links';
import { formDateMin } from '../../../app/utils/fieldRules';
import { dateMessages, fieldInput, fieldMessages, fieldRules, fieldTodo, isBox } from '../fields';
import TipErrors from './TipErrors.vue';
import TipSent from './TipSent.vue';

const props = defineProps<{ formKey: string; successTitle?: string; privacyLink?: EldraLink }>();
const { t } = useI18n();
const forms = useForms();
const spam = useFormSpam(toRef(props, 'formKey'));
const { definition, honeypot, honeypotField, siteKey, turnstileRoot, consentSentence } = spam;
const resolveLink = useEldraLink();

const uid = useUiId();
const idOf = (field: StorefrontFormField) => `tip-${uid}-${field.id}`;
const fields = computed(() => definition.value?.fields ?? []);
const formatLocale = useFormatLocale();
const context = computed(() => ({ t, fields: fields.value, locale: formatLocale.value }));
/** Each field with its checks and their words, made once: a new list is a new check of the field. */
const checks = computed(
  () =>
    new Map(
      fields.value.map((field) => [
        field.id,
        {
          rules: fieldRules(field, context.value),
          ruleMessages: fieldMessages(field, context.value),
        },
      ])
    )
);
const initialValues = computed<FormValues>(() =>
  Object.fromEntries(
    fields.value.map((field) => [
      field.id,
      isBox(field) ? false : field.type === 'date' ? null : '',
    ])
  )
);
const privacyHref = computed(() => resolveLink(props.privacyLink)?.href ?? null);

const sending = ref(false);
const sent = ref(false);
/** The platform's answers about single fields, and about the form as a whole. */
const refusals = ref<Record<string, string>>({});
const failures = ref<string[]>([]);
const attempted = ref(false);
const summary = ref<InstanceType<typeof TipErrors> | null>(null);

const todos = (errors: Readonly<Record<string, string>>) =>
  fields.value
    .filter(({ id }) => errors[id])
    .map((field) => ({ id: idOf(field), text: fieldTodo(field, t) }));

/** What is wrong with the fields now, and no longer why the last one was not sent. */
function onInvalid(): Promise<void> {
  failures.value = [];
  return showErrors();
}

async function showErrors(): Promise<void> {
  attempted.value = true;
  await nextTick();
  summary.value?.focus();
}

function failureOf(result: Extract<StorefrontFormSubmitResult, { ok: false }>): string[] {
  if (result.reason === 'rate-limited') return [t('form.rateLimited')];
  if (result.reason !== 'invalid') return [t('form.unavailable')];
  const unknown = Object.entries(result.errors)
    .filter(([id]) => !fields.value.some((field) => field.id === id))
    .flatMap(([, messages]) => messages);
  return [...result.form, ...unknown];
}

async function onSubmit(typed: FormValues): Promise<void> {
  if (sending.value) return;
  refusals.value = {};
  const challenge = spam.challenge();
  failures.value = challenge === null ? [] : [challenge];
  if (challenge !== null) return showErrors();

  const values = Object.fromEntries(
    fields.value.map((field) => [
      field.id,
      isBox(field) ? typed[field.id] === true : String(typed[field.id] ?? '').trim(),
    ])
  );
  sending.value = true;
  const result = await forms.submit(props.formKey, { values, ...spam.signals() });
  sending.value = false;
  if (result.ok) {
    const next = safeHref(definition.value?.successRedirect ?? '');
    if (next) window.location.assign(next);
    else sent.value = true;
    return;
  }
  spam.reset();
  failures.value = failureOf(result);
  if (result.reason === 'invalid') {
    refusals.value = Object.fromEntries(
      Object.entries(result.errors).flatMap(([id, [message]]) => (message ? [[id, message]] : []))
    );
  }
  await showErrors();
}
</script>

<template>
  <TipSent
    v-if="sent"
    :title="successTitle || t('form.sentTitle')"
    :text="definition?.successMessage || t('form.sentText')"
  />
  <Form
    v-else-if="definition"
    novalidate
    :aria-label="t('form.submit')"
    :initial-values="initialValues"
    :submitting="sending"
    :api-errors="refusals"
    :summary="false"
    :focus-on-invalid="false"
    :classes="{ fields: 'grid grid-cols-1 gap-6.5' }"
    @submit="onSubmit"
    @invalid="onInvalid"
  >
    <template #default="{ errors, values }">
      <TipErrors
        v-if="attempted && (failures.length > 0 || todos(errors).length > 0)"
        ref="summary"
        :failures="failures"
        :todos="todos(errors)"
      />
      <template v-for="field in fields" :key="field.id">
        <FieldCheckbox
          v-if="isBox(field)"
          :id="idOf(field)"
          :name="field.id"
          v-bind="checks.get(field.id)"
          validate-on-value-update
          size="lg"
          class="min-h-11 items-center"
          :classes="{ label: 'text-body' }"
          >{{ field.label }}</FieldCheckbox
        >
        <FieldWrapper
          v-else
          :id="idOf(field)"
          :label="field.label"
          :optional="!field.required"
          :required-mark="false"
          :error="errors[field.id]"
          :classes="{
            label: 'mb-1',
            optionalText: 'font-normal',
            error: 'mt-1 gap-2 text-body font-medium',
            errorIcon: 'size-5.5 mt-0.5',
          }"
        >
          <FieldTextarea
            v-if="field.type === 'textarea'"
            :name="field.id"
            v-bind="checks.get(field.id)"
            validate-on-value-update
            min-height="10.625rem"
            :classes="{ control: 'px-4 py-3' }"
          />
          <FieldSelect
            v-else-if="field.type === 'select'"
            :name="field.id"
            v-bind="checks.get(field.id)"
            :options="field.options ?? []"
            validate-on-value-update
          />
          <FieldDatePicker
            v-else-if="field.type === 'date'"
            :name="field.id"
            v-bind="checks.get(field.id)"
            :messages="dateMessages(field, values, context)"
            :min="formDateMin(field.validation, values)"
            value-format="iso"
            :clearable="!field.required"
          />
          <FieldInput
            v-else
            v-bind="{ ...fieldInput(field), ...checks.get(field.id) }"
            :name="field.id"
            validate-on-value-update
            :classes="{ control: 'px-4' }"
          />
        </FieldWrapper>
      </template>
      <FormHoneypot v-model="honeypot" :name="honeypotField" />
      <div v-if="siteKey" ref="turnstileRoot" />
      <div>
        <!-- The press leaves the focus in the field: a message that comes or goes when a field is left
             would move the button from under the pointer. -->
        <Button
          type="submit"
          variant="primary"
          class="w-full px-7 min-[50.0625rem]:w-auto"
          @mousedown.prevent
          :label="t('form.submitting')"
          >{{ t('form.submit') }}</Button
        >
        <p v-if="consentSentence" class="text-muted mt-4.5">{{ consentSentence }}</p>
        <p class="text-muted mt-4.5">
          {{ t('form.privacy') }}
          <Link
            v-if="privacyHref"
            :href="privacyHref"
            :as="isInternalHref(privacyHref) ? EldraRouterLink : undefined"
            tone="muted"
            class="decoration-current"
            >{{ t('form.privacyLink') }}</Link
          >
        </p>
      </div>
    </template>
  </Form>
  <p v-else class="text-muted" role="status">{{ t('form.notReady') }}</p>
</template>
