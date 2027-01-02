<script setup lang="ts">
/**
 * A form from the platform's Forms page, rendered from its definition: the fields, their labels in
 * the page's locale, which are required, the spam protection and what a visitor is told afterwards
 * are all the merchant's (Studio, `GET /site/v1/forms/{key}`), so one block serves a contact form,
 * a newsletter sign-up or any form a merchant builds. This block owns only the copy around the
 * form — heading, text, button label, consent line — and the look. `preset`:
 *  - `default`: the fields stacked in a two-column `FormLayout` (long fields and checkboxes span
 *    both columns), the button in the actions row.
 *  - `inline`: one field and the button on one row, centred under the copy — a sign-up. A form of
 *    several fields falls back to the stacked layout rather than squeezing them into one row.
 *
 * **Errors are field-keyed.** The form is a vee-validate `Form`, and each field's `rules` are built
 * from the definition (`./validate.ts`: required, the type's shape, length, pattern), so a field is
 * checked when it is left and on submit. A failed check and a `422` from the platform land in the
 * same place — under the field they name, as `FieldWrapper`'s `error` (the platform's through
 * `apiErrors`) — and focus moves to the first invalid control. Messages about the form as a whole (the `422`'s `form`
 * list, a rate limit, the service being down) go in the form's error summary, a `role="alert"`
 * region above the fields. Nothing reaches the platform from a form that fails its own checks, but
 * the platform decides: its messages are shown verbatim and win over the local ones.
 *
 * **Spam.** The definition names a honeypot field: it is rendered off-screen and inert (a person
 * never reaches it) and its value is sent as `hp`. When the merchant enabled Cloudflare Turnstile
 * the widget is rendered under the fields (`useTurnstile`) and the token sent with the submission;
 * a form on a site without it loads nothing third-party.
 *
 * **Success** replaces the form with a `role="status"` panel that takes focus (the submit button
 * that held it is gone), the merchant's confirmation text under a title. A form that subscribes the
 * visitor answers `pending: true` — a confirmation email is on its way — and the title says so. A
 * merchant-set redirect sends the visitor on instead, outside the editor.
 *
 * **A retry is never gated.** The `Form` drops the platform's field messages at the start of every
 * attempt and validates again, so a corrected form, or the same one after a failure that marked no
 * field (every `form`-level message), always reaches the platform.
 */
import { formDateMin, formEarliestDate, formPrefill } from '../../app/utils/fieldRules';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import {
  Button,
  Container,
  EditorPlaceholder,
  FieldWrapper,
  formatDate,
  Section,
  type SectionBackground,
} from '@eldrajs/ui';
import {
  FieldCheckbox,
  FieldDatePicker,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  Form,
  type FormValues,
} from '@eldrajs/ui/vee-validate';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { authorText } from '../../app/utils/authorText';
import { useCurrentPage } from '../../app/composables/useCurrentPage';
import { useEditing } from '../../app/composables/useEditing';
import { useFormatLocale } from '../../app/composables/useRegionalFormat';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useForms } from '../../app/composables/useForms';
import { useTurnstile } from '../../app/composables/useTurnstile';
import { useI18n } from 'vue-i18n';
import { useUiId } from '../../app/composables/useUiId';
import EldraIcon from '../../app/components/EldraIcon.vue';
import FormHoneypot from '../../app/components/FormHoneypot.vue';
import { safeHref } from '../../app/utils/links';
import type {
  StorefrontFormField,
  StorefrontFormSubmitResult,
} from '../../app/storefront/formTypes';
import { formFieldMessages, formFieldRules, invalidDate } from './validate';

const props = defineProps<{ entry: EldraBlockEntry<'form'> }>();
const { data, entryId } = useBlockData(props, 'form');
const { t } = useI18n();
const isEditing = useEditing();
const forms = useForms();
const page = useCurrentPage();
const formatLocale = useFormatLocale();

const uid = useUiId();
const headingId = `form-heading-${uid}`;
const fieldId = (id: string): string => `form-${uid}-${id}`;
const fieldErrorId = (id: string): string => `form-${uid}-${id}-error`;
const fieldHelpId = (id: string): string => `form-${uid}-${id}-help`;

const variant = computed<'default' | 'inline'>(() =>
  data.value.preset === 'inline' ? 'inline' : 'default'
);
const sectionBackground = computed<SectionBackground>(() => data.value.sectionBackground ?? 'none');
const isInverted = computed(
  () => sectionBackground.value === 'primary' || sectionBackground.value === 'accent'
);

const formKey = computed(() => authorText(data.value.formKey));
/** The form every site starts with has its heading in the visitor's language. */
const heading = computed(
  () =>
    authorText(data.value.heading) || (data.value.formKey === 'contact' ? t('form.writeToUs') : '')
);
const text = computed(() => authorText(data.value.text));
const buttonLabelText = computed(() => authorText(data.value.buttonLabel) || t('form.submit'));
const hasConsent = computed(
  () => Array.isArray(data.value.consent?.content) && data.value.consent.content.length > 0
);
const showHeadingHint = computed(() => isEditing.value && heading.value === '');
const showFormHint = computed(() => isEditing.value && formKey.value === '');

const definition = forms.definition(formKey);
const form = computed(() => definition.data.value);
/** A browser reads again what the build could not, so until then a form with no answer is loading. */
const mounted = ref(false);
/** The address's query, which only a browser knows: a page made at build time has none. */
const search = ref('');
onMounted(() => {
  mounted.value = true;
  search.value = window.location.search;
});
watch(
  () => page.search,
  () => {
    if (mounted.value) search.value = window.location.search;
  },
  { flush: 'post' }
);
const isLoading = computed(
  () => definition.pending.value || (!mounted.value && form.value === null)
);

/** Spec "On primary / accent": text on the section switches to the contrast colour. */
const contrastTextClass = computed<string | undefined>(() => {
  if (sectionBackground.value === 'primary') return 'text-primary-contrast';
  if (sectionBackground.value === 'accent') return 'text-accent-contrast';
  return undefined;
});
const mutedToneClass = computed(() => {
  if (sectionBackground.value === 'primary') return 'text-primary-contrast/90';
  if (sectionBackground.value === 'accent') return 'text-accent-contrast/90';
  return 'text-muted';
});
/**
 * The platform's consent sentence of a subscribing form (`{shop}` already filled in). Plain text,
 * rendered as an escaped interpolation, never as HTML, and tied to the submit button with
 * `aria-describedby`: pressing it is the consent, so a screen reader hears the wording with it.
 */
const consentSentence = computed(() => (form.value?.consentText ?? '').trim());
const consentSentenceId = `form-consent-sentence-${uid}`;
const consentSentenceToneClass = computed(() =>
  sectionBackground.value === 'primary'
    ? 'text-primary-contrast/90'
    : sectionBackground.value === 'accent'
      ? 'text-accent-contrast/90'
      : 'text-muted'
);
const consentToneClass = computed(() => {
  if (sectionBackground.value === 'primary') {
    return 'text-primary-contrast/90 [&_a]:text-primary-contrast';
  }
  if (sectionBackground.value === 'accent') {
    return 'text-accent-contrast/90 [&_a]:text-accent-contrast';
  }
  return 'text-muted [&_a]:text-muted';
});
const errorChipClass = computed<string | undefined>(() =>
  isInverted.value ? 'w-fit rounded-sm bg-background px-2 py-1' : undefined
);
const fieldWrapperClasses = computed(() => ({
  label: contrastTextClass.value,
  help: isInverted.value ? mutedToneClass.value : undefined,
  error: errorChipClass.value,
}));
const describedBy = (field: StorefrontFormField, hasError: boolean): string | undefined =>
  [hasError && fieldErrorId(field.id), field.helpText && fieldHelpId(field.id)]
    .filter(Boolean)
    .join(' ') || undefined;
const checkboxClasses = computed(() => ({ label: contrastTextClass.value }));

/* ---------------------------------------------------------------------- */
/* State                                                                   */
/* ---------------------------------------------------------------------- */

/** The platform's messages for the fields it refused, under those fields (`apiErrors`). */
const fieldRefusals = ref<Record<string, string>>({});
/** Messages about the form as a whole, in its summary. */
const formErrors = ref<string[]>([]);
const honeypot = ref('');
const isSubmitting = ref(false);
const succeeded = ref<{ pending: boolean } | null>(null);
/** A new, empty form after "Send another", or when the definition names another form. */
const round = ref(0);

/** What the merchant lets the address or the page's title fill in; the visitor can change it. */
const prefilled = computed(() =>
  formPrefill(form.value?.fields ?? [], { search: search.value, pageTitle: page.title })
);
/** What every field starts on: what is filled in for the visitor, an empty answer or an unticked box. */
const initialValues = computed<FormValues>(() =>
  Object.fromEntries(
    (form.value?.fields ?? []).map((field) => [
      field.id,
      isBoolean(field) ? false : (prefilled.value[field.id] ?? (field.type === 'date' ? null : '')),
    ])
  )
);

const formRoot = ref<InstanceType<typeof Form> | null>(null);
// Only an empty answer, or the one last filled in, follows the address: what the visitor wrote stays.
watch(
  prefilled,
  (next, before) => {
    const context = formRoot.value?.form;
    for (const [id, value] of Object.entries(next)) {
      const current = context?.values[id];
      if (current === value || (current && current !== before[id])) continue;
      context?.setFieldValue(id, value, false);
    }
  },
  { flush: 'post' }
);

/** Starts over when the definition arrives, or the form it names changes. */
watch(
  () => form.value?.key,
  () => {
    fieldRefusals.value = {};
    formErrors.value = [];
    succeeded.value = null;
    round.value += 1;
  }
);

const fieldRules = computed(
  () =>
    new Map(
      (form.value?.fields ?? []).map((field) => [
        field.id,
        formFieldRules(field, t, { fields: form.value?.fields, locale: formatLocale.value }),
      ])
    )
);
const fieldMessages = computed(
  () =>
    new Map(
      (form.value?.fields ?? []).map((field) => [
        field.id,
        formFieldMessages(field, t, formatLocale.value),
      ])
    )
);

const statusRoot = ref<HTMLElement | null>(null);
const consentRoot = ref<HTMLElement | null>(null);
const turnstileRoot = ref<HTMLElement | null>(null);
useRichTextScrollRegions(consentRoot, (caption) => caption ?? t('form.richTextTableLabel'));

const turnstileKey = computed(() =>
  succeeded.value ? null : (form.value?.turnstileSiteKey ?? null)
);
const turnstile = useTurnstile(turnstileKey, turnstileRoot);

/** Inline only when the form is one text-like field, which is the one shape a row can hold. */
const isInlineRow = computed(() => {
  const fields = form.value?.fields ?? [];
  return (
    variant.value === 'inline' &&
    fields.length === 1 &&
    fields[0] !== undefined &&
    !isBoolean(fields[0]) &&
    fields[0].type !== 'textarea' &&
    fields[0].type !== 'select'
  );
});

const layout = computed(() => (variant.value === 'default' ? 'two' : 'single'));
const fieldsClass = computed(() =>
  isInlineRow.value
    ? 'grid gap-3 @two-col:grid-cols-[1fr_auto] @two-col:items-end'
    : variant.value === 'inline'
      ? 'grid gap-4'
      : undefined
);

const isSplitCentered = computed(() => variant.value === 'inline');
const outerClass = computed(() =>
  isSplitCentered.value
    ? 'mx-auto max-w-[36rem] text-center'
    : 'wide:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] wide:gap-14 mid:gap-10 grid items-start gap-5'
);
const copyClass = 'grid gap-3';

const NUMERIC_INPUT_MODE: Partial<
  Record<StorefrontFormField['type'], 'tel' | 'email' | 'decimal' | 'url'>
> = {
  phone: 'tel',
  email: 'email',
  number: 'decimal',
  url: 'url',
};
const LONG_DAY = { day: 'numeric', month: 'long', year: 'numeric' } as const;
const AUTOCOMPLETE: Partial<Record<string, string>> = {
  name: 'name',
  email: 'email',
  tel: 'tel',
  phone: 'tel',
};
/** A checkbox and a consent are both a boolean control; `required` means it must be checked. */
function isBoolean(field: StorefrontFormField): boolean {
  return field.type === 'checkbox' || field.type === 'consent';
}

/** What a typed date the picker refuses is told: not a date, or the reason the day is out of reach. */
function dateMessages(field: StorefrontFormField, values: FormValues): Record<string, string> {
  const own = formEarliestDate(field.validation);
  const min = formDateMin(field.validation, values);
  const other = form.value?.fields.find(({ id }) => id === field.validation?.onOrAfter);
  const outOfRange =
    other !== undefined && min !== undefined && min !== own
      ? t('form.dateBefore', { field: other.label })
      : t('form.dateTooEarly', {
          date: min === undefined ? '' : formatDate(min, formatLocale.value, LONG_DAY),
        });
  return {
    datePickerInvalid: invalidDate(t, formatLocale.value),
    datePickerOutOfRange: outOfRange,
  };
}

function autocompleteFor(field: StorefrontFormField): string | undefined {
  return (
    AUTOCOMPLETE[field.id] ??
    (field.type === 'email'
      ? 'email'
      : field.type === 'phone'
        ? 'tel'
        : field.type === 'url'
          ? 'url'
          : undefined)
  );
}

// A number field stays `type="text"` with `inputmode="decimal"`: a `type="number"` input blanks a
// value the browser's locale does not parse (a decimal comma), which would submit it empty.
function inputType(field: StorefrontFormField): 'text' | 'email' | 'tel' | 'url' {
  if (field.type === 'phone') return 'tel';
  if (field.type === 'email' || field.type === 'url') return field.type;
  return 'text';
}

/* ---------------------------------------------------------------------- */
/* Submit                                                                  */
/* ---------------------------------------------------------------------- */

async function focusFirstRefused(): Promise<void> {
  await nextTick();
  const first = (form.value?.fields ?? []).find((field) => fieldRefusals.value[field.id]);
  if (first === undefined) return;
  document.getElementById(fieldId(first.id))?.focus();
}

async function focusStatus(): Promise<void> {
  await nextTick();
  statusRoot.value?.focus();
}

function formMessageFor(result: Extract<StorefrontFormSubmitResult, { ok: false }>): string[] {
  if (result.reason === 'invalid') {
    return result.form.length > 0 ? result.form : [];
  }
  switch (result.reason) {
    case 'rate-limited':
      return [t('form.rateLimited')];
    case 'too-large':
      return [t('form.tooLarge')];
    case 'unsupported':
      return [t('form.unsupported')];
    default:
      return [t('form.unavailable')];
  }
}

function redirectTarget(): string | null {
  const target = form.value?.successRedirect;
  return target ? safeHref(target) : null;
}

async function onSubmit(submitted: FormValues): Promise<void> {
  // Spec "Submitting": repeat submits are ignored. The submit Button stays clickable while loading,
  // so this guard is what stops them.
  if (isSubmitting.value) return;
  const current = form.value;
  if (current === null) return;

  formErrors.value = [];
  fieldRefusals.value = {};
  if (current.turnstileSiteKey !== null && turnstile.token.value === null) {
    formErrors.value = [
      turnstile.failed.value ? t('form.turnstileFailed') : t('form.turnstileRequired'),
    ];
    return;
  }

  const values: Record<string, string | boolean> = {};
  for (const field of current.fields) {
    const value = submitted[field.id];
    values[field.id] = isBoolean(field) ? value === true : String(value ?? '');
  }

  isSubmitting.value = true;
  const result = await forms.submit(current.key, {
    values,
    ...(turnstile.token.value ? { turnstileToken: turnstile.token.value } : {}),
    ...(honeypot.value ? { hp: honeypot.value } : {}),
  });
  isSubmitting.value = false;

  if (result.ok) {
    succeeded.value = { pending: result.pending };
    const redirect = isEditing.value ? null : redirectTarget();
    if (redirect !== null) {
      window.location.assign(redirect);
      return;
    }
    await focusStatus();
    return;
  }

  // A token is single-use: whatever failed, the next attempt needs a fresh one.
  turnstile.reset();
  if (result.reason === 'invalid') {
    const refusals: Record<string, string> = {};
    for (const field of current.fields) {
      const message = result.errors[field.id]?.[0];
      if (message !== undefined) refusals[field.id] = message;
    }
    fieldRefusals.value = refusals;
    // A message about a field this form does not render would otherwise vanish.
    const orphaned = Object.entries(result.errors)
      .filter(([id]) => !current.fields.some((field) => field.id === id))
      .flatMap(([, messages]) => messages);
    const summary = [...result.form, ...orphaned];
    formErrors.value =
      summary.length > 0 || Object.keys(result.errors).length > 0
        ? summary
        : [t('form.invalidForm')];
    if (Object.keys(refusals).length > 0) await focusFirstRefused();
    return;
  }
  formErrors.value = formMessageFor(result);
}

async function onSendAnother(): Promise<void> {
  honeypot.value = '';
  fieldRefusals.value = {};
  formErrors.value = [];
  round.value += 1;
  succeeded.value = null;
  await nextTick();
  const first = form.value?.fields[0];
  if (first) document.getElementById(fieldId(first.id))?.focus();
}

const successTitle = computed(
  () =>
    authorText(data.value.successTitle) ||
    (succeeded.value?.pending ? t('form.successTitlePending') : t('form.successTitle'))
);
</script>

<template>
  <!-- A message that comes when a field is left would move the button from under the pointer, so a press
       on it leaves the focus where it was. -->
  <Section
    :background="sectionBackground"
    spacing="md"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container width="wide">
      <div :class="outerClass">
        <div :class="copyClass">
          <h2 v-if="heading" :id="headingId" class="text-h2">
            {{ heading }}
          </h2>
          <EditorPlaceholder
            v-else-if="showHeadingHint"
            :id="headingId"
            inline
            :label="t('form.headingHintLabel')"
          />
          <p v-if="text" class="text-base leading-[1.6]" :class="mutedToneClass">{{ text }}</p>
        </div>

        <div class="text-left" :class="isSplitCentered && 'mt-6'">
          <EditorPlaceholder
            v-if="showFormHint"
            :label="t('form.formHintLabel')"
            :help="t('form.formHintHelp')"
          />

          <p v-else-if="isLoading" role="status" class="text-body-sm" :class="mutedToneClass">
            {{ t('form.loading') }}
          </p>

          <p
            v-else-if="form === null"
            role="alert"
            class="text-body-sm"
            :class="[mutedToneClass, errorChipClass]"
          >
            {{ t('form.loadFailed') }}
          </p>

          <Form
            v-else-if="!succeeded"
            ref="formRoot"
            :key="`${form.key}-${round}`"
            :layout="layout"
            :aria-label="form.name"
            :submitting="isSubmitting"
            :initial-values="initialValues"
            :api-errors="fieldRefusals"
            :summary="false"
            :form-errors="formErrors"
            :classes="{ fields: fieldsClass, actions: 'justify-start' }"
            @submit="onSubmit"
          >
            <template #errorSummary>
              <p v-for="message in formErrors" :key="message" class="font-medium">{{ message }}</p>
            </template>

            <template #default="{ errors, values }">
              <template v-for="field in form.fields" :key="field.id">
                <div v-if="isBoolean(field)" class="@two-col:col-span-2 grid gap-1">
                  <FieldCheckbox
                    :id="fieldId(field.id)"
                    :name="field.id"
                    :rules="fieldRules.get(field.id)"
                    :rule-messages="fieldMessages.get(field.id)"
                    :described-by="describedBy(field, Boolean(errors[field.id]))"
                    :classes="checkboxClasses"
                  >
                    {{ field.label }}
                  </FieldCheckbox>
                  <p
                    v-if="field.helpText"
                    :id="fieldHelpId(field.id)"
                    class="text-field-note"
                    :class="mutedToneClass"
                  >
                    {{ field.helpText }}
                  </p>
                  <p
                    v-if="errors[field.id]"
                    :id="fieldErrorId(field.id)"
                    class="text-field-note text-danger flex items-start gap-1.25 font-medium"
                    :class="errorChipClass"
                  >
                    <EldraIcon
                      name="alert-circle"
                      size="sm"
                      class="size-4 shrink-0 translate-y-[0.1em]"
                      aria-hidden="true"
                    />
                    <span>{{ errors[field.id] }}</span>
                  </p>
                </div>

                <FieldWrapper
                  v-else
                  :id="fieldId(field.id)"
                  :label="field.label"
                  :optional="!field.required && form.fields.length > 1"
                  :required-mark="field.required"
                  :full="field.type === 'textarea'"
                  :error="errors[field.id]"
                  :help="field.helpText"
                  :classes="fieldWrapperClasses"
                >
                  <FieldTextarea
                    v-if="field.type === 'textarea'"
                    :name="field.id"
                    :rules="fieldRules.get(field.id)"
                    :rule-messages="fieldMessages.get(field.id)"
                    :placeholder="field.placeholder"
                    min-height="8rem"
                  />
                  <FieldSelect
                    v-else-if="field.type === 'select'"
                    :name="field.id"
                    :rules="fieldRules.get(field.id)"
                    :rule-messages="fieldMessages.get(field.id)"
                    :options="field.options ?? []"
                    :placeholder="field.placeholder ?? t('form.selectPlaceholder')"
                    clearable
                  />
                  <FieldDatePicker
                    v-else-if="field.type === 'date'"
                    :name="field.id"
                    :rules="fieldRules.get(field.id)"
                    :rule-messages="fieldMessages.get(field.id)"
                    :messages="dateMessages(field, values)"
                    :min="formDateMin(field.validation, values)"
                    :placeholder="field.placeholder"
                    value-format="iso"
                    :clearable="!field.required"
                  />
                  <FieldInput
                    v-else
                    :type="inputType(field)"
                    :name="field.id"
                    :rules="fieldRules.get(field.id)"
                    :rule-messages="fieldMessages.get(field.id)"
                    :inputmode="NUMERIC_INPUT_MODE[field.type]"
                    :autocomplete="autocompleteFor(field)"
                    :size="isInlineRow ? 'lg' : undefined"
                    :placeholder="field.placeholder"
                  />
                </FieldWrapper>
              </template>

              <!-- The honeypot: off-screen and inert, so a person never reaches it; a bot that fills
                 every input does, and the platform drops the submission. -->
              <FormHoneypot v-model="honeypot" :name="form.honeypotField" />

              <div v-if="form.turnstileSiteKey" ref="turnstileRoot" class="@two-col:col-span-2" />

              <Button
                v-if="isInlineRow"
                type="submit"
                @mousedown.prevent
                variant="primary"
                size="lg"
                class="@two-col:w-auto w-full"
                :label="t('form.submitting')"
                :aria-describedby="consentSentence ? consentSentenceId : undefined"
              >
                {{ buttonLabelText }}
              </Button>
              <p
                v-if="isInlineRow && consentSentence"
                :id="consentSentenceId"
                data-part="consent-sentence"
                class="text-body-sm @two-col:col-span-2"
                :class="consentSentenceToneClass"
              >
                {{ consentSentence }}
              </p>

              <div ref="consentRoot" class="@two-col:col-span-2">
                <!-- Under this block's own `h2`, so any heading in the consent copy starts at `h3`. -->
                <EldraRichText
                  v-if="hasConsent"
                  class="prose-eldra text-body-sm"
                  :class="consentToneClass"
                  :entry-id="entryId"
                  field="consent"
                  :doc="data.consent"
                  api-id="form"
                  :min-heading-level="3"
                />
              </div>
            </template>

            <template v-if="!isInlineRow" #actions>
              <div v-if="consentSentence" class="grid w-full gap-2">
                <Button
                  type="submit"
                  @mousedown.prevent
                  variant="primary"
                  size="lg"
                  class="@two-col:w-fit w-full px-7 font-bold"
                  :label="t('form.submitting')"
                  :aria-describedby="consentSentenceId"
                >
                  {{ buttonLabelText }}
                </Button>
                <p
                  :id="consentSentenceId"
                  data-part="consent-sentence"
                  class="text-body-sm"
                  :class="consentSentenceToneClass"
                >
                  {{ consentSentence }}
                </p>
              </div>
              <Button
                v-else
                type="submit"
                @mousedown.prevent
                variant="primary"
                size="lg"
                class="px-7 font-bold"
                :label="t('form.submitting')"
              >
                {{ buttonLabelText }}
              </Button>
            </template>
          </Form>

          <div
            ref="statusRoot"
            role="status"
            tabindex="-1"
            :class="
              succeeded
                ? 'border-border bg-background text-text mt-3 flex items-start gap-3 rounded-lg border p-5'
                : ''
            "
          >
            <template v-if="succeeded && form">
              <EldraIcon
                name="circle-check"
                size="lg"
                class="text-success shrink-0"
                aria-hidden="true"
              />
              <div class="grid gap-1">
                <p class="font-semibold">{{ successTitle }}</p>
                <p v-if="form.successMessage" class="text-muted">{{ form.successMessage }}</p>
                <div v-if="variant === 'default'" class="mt-2">
                  <Button variant="outline" type="button" @click="onSendAnother">{{
                    t('form.sendAnother')
                  }}</Button>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Container>
  </Section>
</template>
