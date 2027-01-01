<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch, type ComponentPublicInstance } from 'vue';
import { provideEldraUiMessages, useMessages } from '../../composables/useMessages';
import type { UiMessages } from '../../messages/en-US';
import { useUiId } from '../../utils/id';
import Button from '../button/Button.vue';
import { formDateMin } from '@eldrajs/sdk';
import Checkbox from '../checkbox/Checkbox.vue';
import FieldError from '../field-wrapper/FieldError.vue';
import FieldWrapper from '../field-wrapper/FieldWrapper.vue';
import { focusInvalid } from '../form-layout/focusInvalid';
import FormLayout from '../form-layout/FormLayout.vue';
import type { FormLayoutSubmitPayload, FormLayoutVariant } from '../form-layout/types';
import Input from '../input/Input.vue';
import type { InputType } from '../input/types';
import DatePicker from '../date-picker/DatePicker.vue';
import Select from '../select/Select.vue';
import Textarea from '../textarea/Textarea.vue';
import { isBooleanField } from './localize';
import type {
  SiteFormFailure,
  SiteFormField,
  SiteFormProps,
  SiteFormSuccess,
  SiteFormValue,
} from './types';
import { useSiteForm } from './useSiteForm';
import { provideEldraUiLocale } from '../../composables/useLocale';
import { useEldraScope } from '../../composables/useEldraScope';
import { SECTION_QUIET_TEXT, SECTION_TEXT } from '../../utils/sectionText';

const eldra = useEldraScope();

const props = withDefaults(defineProps<SiteFormProps>(), {
  definition: undefined,
  formKey: undefined,
  pagePath: undefined,
  pageTitle: undefined,
  layout: 'single',
  heading: undefined,
  headingLevel: 2,
  submitLabel: undefined,
  navigate: undefined,
  messages: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  success: [success: SiteFormSuccess];
  error: [failure: SiteFormFailure];
}>();

defineSlots<{
  loading?(): unknown;
  failed?(): unknown;
  submit?(props: { label: string; submitting: boolean; describedBy: string | undefined }): unknown;
  success?(props: { pending: boolean; title: string; message: string; reset: () => void }): unknown;
}>();

const m = useMessages(() => props.messages);
const subtreeMessages = reactive({ ...m.value }) as UiMessages;
watch(m, (next) => Object.assign(subtreeMessages, next));
provideEldraUiMessages(subtreeMessages);

provideEldraUiLocale(() => props.locale);

const site = useSiteForm({
  definition: () => props.definition,
  formKey: () => props.formKey,
  client: () => props.client,
  locale: () => props.locale,
  pagePath: () => props.pagePath,
  pageTitle: () => props.pageTitle,
  messages: () => props.messages,
});
const { form, status, values, errors, formErrors, honeypot, submitting, success } = site;
const setTurnstileRoot = (element: Element | ComponentPublicInstance | null): void => {
  site.turnstileRoot.value = element instanceof HTMLElement ? element : null;
};

const uid = useUiId('site-form');
const fieldId = (id: string): string => `${uid.value}-${id}`;
const errorId = (id: string): string => `${fieldId(id)}-error`;
const helpId = (id: string): string => `${fieldId(id)}-help`;
const describedBy = (field: SiteFormField): string | undefined =>
  [errors[field.id] && errorId(field.id), field.helpText && helpId(field.id)]
    .filter(Boolean)
    .join(' ') || undefined;
const consentId = computed(() => `${uid.value}-consent`);

const isInlineRow = computed(() => {
  const fields = form.value?.fields ?? [];
  const only = fields[0];
  return (
    props.layout === 'inline' &&
    fields.length === 1 &&
    only !== undefined &&
    !isBooleanField(only) &&
    only.type !== 'textarea' &&
    only.type !== 'select'
  );
});
const layout = computed<FormLayoutVariant>(() =>
  props.layout === 'inline' ? (isInlineRow.value ? 'inline' : 'single') : props.layout
);

const INPUT_TYPE: Partial<Record<SiteFormField['type'], InputType>> = {
  email: 'email',
  phone: 'tel',
  url: 'url',
};
const INPUT_MODE: Partial<Record<SiteFormField['type'], string>> = {
  email: 'email',
  phone: 'tel',
  url: 'url',
  number: 'decimal',
};
const AUTOCOMPLETE_BY_ID: Record<string, string> = {
  name: 'name',
  email: 'email',
  phone: 'tel',
  tel: 'tel',
  company: 'organization',
};
const AUTOCOMPLETE_BY_TYPE: Partial<Record<SiteFormField['type'], string>> = {
  email: 'email',
  phone: 'tel',
  url: 'url',
};
const autocompleteFor = (field: SiteFormField): string | undefined =>
  AUTOCOMPLETE_BY_TYPE[field.type] ?? AUTOCOMPLETE_BY_ID[field.id.toLowerCase()];

const textOf = (id: string): string => {
  const value = values[id];
  return typeof value === 'string' ? value : '';
};
const setValue = (id: string, value: SiteFormValue | undefined): void =>
  site.setValue(id, value ?? '');

const submitText = computed(() => props.submitLabel ?? m.value.formSubmit);
const successTitle = computed(() =>
  success.value?.pending ? m.value.formPendingTitle : m.value.formSuccessTitle
);
const successMessage = computed(
  () => form.value?.successMessage || (success.value?.pending ? m.value.formPendingMessage : '')
);

const spansRow = computed(() => [
  layout.value === 'two' && 'eldra:@two-col:col-span-2',
  layout.value === 'inline' && 'eldra:basis-full',
]);

const noticeClass = computed(() => [
  'eldra:text-body-sm eldra:text-muted',
  SECTION_QUIET_TEXT,
  props.classes?.notice,
]);
const layoutClasses = computed(() => ({
  heading: props.classes?.heading,
  errorSummary: props.classes?.errorSummary,
  fields: props.classes?.fields,
  actions: props.classes?.actions,
}));
const fieldClasses = computed(() => ({
  label: props.classes?.label,
  help: props.classes?.help,
  requiredMark: props.classes?.requiredMark,
  optionalText: props.classes?.optionalText,
  error: props.classes?.error,
}));
const errorClasses = computed(() => ({ error: props.classes?.error }));
const controlClasses = computed(() => ({ control: props.classes?.control }));
const dateClasses = computed(() => ({ control: props.classes?.control }));
const boxHelpClass = computed(() => [
  'eldra:text-field-note eldra:text-muted',
  SECTION_QUIET_TEXT,
  props.classes?.help,
]);
const selectClasses = computed(() => ({ trigger: props.classes?.control }));
const booleanFieldClass = computed(() => [
  ['eldra:grid eldra:gap-1', spansRow.value],
  props.classes?.field,
]);
const turnstileClass = computed(() => [
  [spansRow.value, layout.value === 'inline' && 'eldra:order-2'],
  props.classes?.turnstile,
]);
const consentClass = computed(() => [
  [
    'eldra:text-body-sm eldra:text-muted',
    layout.value === 'inline' && 'eldra:order-3 eldra:basis-full',
  ],
  SECTION_QUIET_TEXT,
  props.classes?.consentText,
]);
const consentUnderButton = computed(
  () => Boolean(form.value?.consentText) && layout.value !== 'inline'
);
const submitClass = computed(() => [
  consentUnderButton.value && 'eldra:w-full eldra:@two-col:w-fit eldra:@two-col:justify-self-end',
  props.classes?.submit,
]);
const successClass = computed(() => [
  'eldra:grid eldra:gap-1 eldra:focus:outline-none',
  props.classes?.success,
]);
const successTitleClass = computed(() => [
  'eldra:text-body eldra:text-text eldra:font-semibold',
  SECTION_TEXT,
  props.classes?.successTitle,
]);
const successMessageClass = computed(() => [
  'eldra:text-body eldra:text-muted',
  SECTION_QUIET_TEXT,
  props.classes?.successMessage,
]);

const successRoot = ref<HTMLElement | null>(null);

async function focusFirstInvalid(): Promise<void> {
  await nextTick();
  const first = (form.value?.fields ?? []).find((field) => errors[field.id]);
  const element = first ? document.getElementById(fieldId(first.id)) : null;
  if (element) focusInvalid(element);
}

type Picker = InstanceType<typeof DatePicker>;
const pickers: Record<string, Picker | null> = {};
const keepPicker = (id: string, picker: unknown): void => {
  pickers[id] = picker as Picker | null;
};
function setReadable(id: string, readable: boolean): void {
  site.setReadable(id, readable, pickers[id]?.invalidReason);
}

function onSubmit({ event }: FormLayoutSubmitPayload): Promise<void> {
  event.preventDefault();
  return send();
}

/** A press with a control marked invalid comes here too: every check runs again and says its reason. */
async function send(): Promise<void> {
  for (const [id, picker] of Object.entries(pickers)) {
    if (picker) setReadable(id, picker.isValid);
  }
  const outcome = await site.submit();
  if (outcome.kind === 'invalid') {
    await focusFirstInvalid();
    return;
  }
  if (outcome.kind === 'failed') {
    emit('error', outcome.failure);
    if (outcome.failure.reason === 'refused') await focusFirstInvalid();
    return;
  }
  if (outcome.kind !== 'success') return;
  emit('success', outcome.success);
  const redirect = outcome.success.redirect;
  if (redirect !== null) {
    if (redirect.startsWith('/') && props.navigate) props.navigate(redirect);
    else window.location.assign(redirect);
    return;
  }
  await nextTick();
  successRoot.value?.focus();
}

async function sendAnother(): Promise<void> {
  site.reset();
  await nextTick();
  const first = form.value?.fields[0];
  const element = first ? document.getElementById(fieldId(first.id)) : null;
  if (element) focusInvalid(element);
}
</script>

<template>
  <div
    :data-eldra-slot="eldra.slotHost('loading', 'failed')"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
  >
    <slot v-if="status === 'loading'" name="loading">
      <p :data-eldra-scope="eldra.scope" data-part="notice" role="status" :class="noticeClass">
        {{ m.formLoading }}
      </p>
    </slot>

    <slot v-else-if="status === 'failed' || !form" name="failed">
      <p :data-eldra-scope="eldra.scope" data-part="notice" role="alert" :class="noticeClass">
        {{ m.formLoadFailed }}
      </p>
    </slot>

    <div
      v-else-if="success"
      ref="successRoot"
      :data-eldra-slot="eldra.slotHost('success')"
      :data-eldra-scope="eldra.scope"
      data-part="success"
      role="status"
      tabindex="-1"
      :class="successClass"
    >
      <slot
        name="success"
        :pending="success.pending"
        :title="successTitle"
        :message="successMessage"
        :reset="sendAnother"
      >
        <p data-part="successTitle" :class="successTitleClass">{{ successTitle }}</p>
        <p v-if="successMessage" data-part="successMessage" :class="successMessageClass">
          {{ successMessage }}
        </p>
      </slot>
    </div>

    <FormLayout
      v-else
      :layout="layout"
      :heading="heading"
      :heading-level="headingLevel"
      :aria-label="heading ? undefined : form.name"
      :submitting="submitting"
      :class="classes?.form"
      :classes="layoutClasses"
      :focus-on-invalid="false"
      @submit="onSubmit"
      @invalid="send"
    >
      <template v-if="formErrors.length > 0" #errorSummary>
        <p
          v-for="(message, index) in formErrors"
          :key="index"
          :data-eldra-scope="eldra.scope"
          class="eldra:m-0"
        >
          {{ message }}
        </p>
      </template>

      <template v-for="field in form.fields" :key="field.id">
        <div
          v-if="isBooleanField(field)"
          :data-eldra-scope="eldra.scope"
          data-part="field"
          :class="booleanFieldClass"
        >
          <Checkbox
            :id="fieldId(field.id)"
            :model-value="values[field.id] === true"
            :name="field.id"
            :required="field.required"
            :invalid="Boolean(errors[field.id])"
            :described-by="describedBy(field)"
            :class="classes?.checkbox"
            @update:model-value="setValue(field.id, $event)"
          >
            {{ field.label }}
          </Checkbox>
          <p
            v-if="field.helpText"
            :id="helpId(field.id)"
            :data-eldra-scope="eldra.scope"
            data-part="help"
            :class="boxHelpClass"
          >
            {{ field.helpText }}
          </p>
          <FieldError v-if="errors[field.id]" :id="errorId(field.id)" :classes="errorClasses">
            {{ errors[field.id] }}
          </FieldError>
        </div>

        <FieldWrapper
          v-else
          :id="fieldId(field.id)"
          :label="field.label"
          :required="field.required"
          :optional="!field.required && form.fields.length > 1"
          :full="field.type === 'textarea'"
          :error="errors[field.id]"
          :help="field.helpText"
          :class="classes?.field"
          :classes="fieldClasses"
        >
          <Textarea
            v-if="field.type === 'textarea'"
            :model-value="textOf(field.id)"
            :name="field.id"
            :placeholder="field.placeholder"
            :classes="controlClasses"
            @update:model-value="setValue(field.id, $event)"
          />
          <Select
            v-else-if="field.type === 'select'"
            :model-value="textOf(field.id)"
            :name="field.id"
            :options="field.options ?? []"
            :placeholder="field.placeholder"
            :clearable="!field.required"
            :classes="selectClasses"
            @update:model-value="setValue(field.id, $event)"
          />
          <DatePicker
            v-else-if="field.type === 'date'"
            :ref="(picker) => keepPicker(field.id, picker)"
            :locale="locale"
            :model-value="textOf(field.id) || null"
            value-format="iso"
            :min="formDateMin(field.validation, values)"
            :name="field.id"
            :clearable="!field.required"
            :messages="messages"
            :classes="dateClasses"
            @update:model-value="setValue(field.id, typeof $event === 'string' ? $event : '')"
            @update:valid="setReadable(field.id, $event)"
          />
          <Input
            v-else
            :model-value="textOf(field.id)"
            :type="INPUT_TYPE[field.type] ?? 'text'"
            :inputmode="INPUT_MODE[field.type]"
            :autocomplete="autocompleteFor(field)"
            :name="field.id"
            :placeholder="field.placeholder"
            :classes="controlClasses"
            @update:model-value="setValue(field.id, $event)"
          />
        </FieldWrapper>
      </template>

      <!-- The honeypot: hidden from people and assistive technology, filled only by a bot. -->
      <div
        v-if="form.honeypotField"
        :data-eldra-scope="eldra.scope"
        class="eldra:sr-only"
        aria-hidden="true"
        inert
      >
        <input
          v-model="honeypot"
          type="text"
          :name="form.honeypotField"
          tabindex="-1"
          autocomplete="off"
        />
      </div>

      <div
        v-if="form.turnstileSiteKey"
        :data-eldra-scope="eldra.scope"
        :ref="setTurnstileRoot"
        data-part="turnstile"
        :class="turnstileClass"
      />

      <p
        v-if="form.consentText && layout === 'inline'"
        :data-eldra-scope="eldra.scope"
        :id="consentId"
        data-part="consentText"
        :class="consentClass"
      >
        {{ form.consentText }}
      </p>

      <template #actions>
        <div
          v-if="consentUnderButton"
          :data-eldra-slot="eldra.slotHost('submit')"
          :data-eldra-scope="eldra.scope"
          class="eldra:grid eldra:w-full eldra:gap-2"
        >
          <slot name="submit" :label="submitText" :submitting="submitting" :describedBy="consentId">
            <Button
              type="submit"
              variant="primary"
              :label="m.formSubmitting"
              :aria-describedby="consentId"
              :class="submitClass"
            >
              {{ submitText }}
            </Button>
          </slot>
          <p
            :data-eldra-scope="eldra.scope"
            :id="consentId"
            data-part="consentText"
            :class="consentClass"
          >
            {{ form.consentText }}
          </p>
        </div>
        <slot
          v-else
          name="submit"
          :label="submitText"
          :submitting="submitting"
          :describedBy="form.consentText ? consentId : undefined"
        >
          <Button
            type="submit"
            variant="primary"
            :label="m.formSubmitting"
            :aria-describedby="form.consentText ? consentId : undefined"
            :class="submitClass"
          >
            {{ submitText }}
          </Button>
        </slot>
      </template>
    </FormLayout>
  </div>
</template>
