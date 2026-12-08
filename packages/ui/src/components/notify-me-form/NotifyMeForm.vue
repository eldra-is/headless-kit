<script setup lang="ts">
import type { EldraWaitlistNotice } from '@eldrajs/sdk';
import { numberFormat } from '@eldrajs/sdk/format';
import { dateTimeFormat } from '@eldrajs/sdk/format/date';
import { computed, nextTick, onMounted, ref, watch, type ComponentPublicInstance } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useMessages } from '../../composables/useMessages';
import { useUiId } from '../../utils/id';
import Button from '../button/Button.vue';
import Checkbox from '../checkbox/Checkbox.vue';
import FieldWrapper from '../field-wrapper/FieldWrapper.vue';
import FormLayout from '../form-layout/FormLayout.vue';
import Input from '../input/Input.vue';
import { pickLocalized } from '../site-form/localize';
import { useTurnstile } from '../site-form/turnstile';
import { EMAIL } from '../site-form/validate';
import type {
  NotifyMeFormFailure,
  NotifyMeFormFailureReason,
  NotifyMeFormProps,
  NotifyMeFormSuccess,
} from './types';

const eldra = useEldraScope();

const props = withDefaults(defineProps<NotifyMeFormProps>(), {
  variantId: undefined,
  dropId: undefined,
  quantity: undefined,
  launchAt: undefined,
  notice: undefined,
  pagePath: undefined,
  heading: undefined,
  headingLevel: 2,
  submitLabel: undefined,
  messages: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  success: [success: NotifyMeFormSuccess];
  error: [failure: NotifyMeFormFailure];
}>();

defineSlots<{
  success?(props: {
    email: string;
    newsletter: boolean;
    title: string;
    message: string;
    reset: () => void;
  }): unknown;
}>();

const m = useMessages(() => props.messages);
const uid = useUiId('notify-me');
const emailId = computed(() => `${uid.value}-email`);
const sentenceId = computed(() => `${uid.value}-sentence`);

const fetched = ref<EldraWaitlistNotice | null>(null);
const closed = ref(false);
const notice = computed(() => props.notice ?? fetched.value);
const shown = computed(() => notice.value?.show === true && !closed.value);
const sentence = computed(() => pickLocalized(notice.value?.sentence, props.locale));
const newsletterLabel = computed(() => pickLocalized(notice.value?.newsletterLabel, props.locale));

const email = ref('');
const newsletter = ref(false);
const honeypot = ref('');
const emailError = ref<string | undefined>();
const formError = ref<string | undefined>();
const submitting = ref(false);
const inStock = ref(false);
const done = ref<NotifyMeFormSuccess | null>(null);
const successRoot = ref<HTMLElement | null>(null);

const turnstileRoot = ref<HTMLElement | null>(null);
const setTurnstileRoot = (element: Element | ComponentPublicInstance | null): void => {
  turnstileRoot.value = element instanceof HTMLElement ? element : null;
};
const turnstileKey = computed(() =>
  done.value || inStock.value ? null : (notice.value?.turnstileSiteKey ?? null)
);
const turnstile = useTurnstile(turnstileKey, turnstileRoot);

onMounted(async () => {
  if (props.notice !== undefined) return;
  try {
    fetched.value = await props.client.waitlists.notice(
      undefined,
      props.dropId ? { kind: 'DROP' } : undefined
    );
  } catch (cause) {
    emit('error', { reason: 'unavailable', cause });
  }
});

function startOver(): void {
  done.value = null;
  inStock.value = false;
  formError.value = undefined;
}

watch(() => [props.variantId, props.dropId], startOver);
watch(email, () => {
  emailError.value = undefined;
});

function checkEmail(): boolean {
  const text = email.value.trim();
  if (text === '') emailError.value = m.value.formRequired;
  else if (text.length > 254 || !EMAIL.test(text)) emailError.value = m.value.formInvalidEmail;
  return emailError.value === undefined;
}

function problemOf(error: unknown): {
  status?: number;
  errorId?: string;
  field?: string;
  detail?: string;
} {
  if (typeof error !== 'object' || error === null) return {};
  const record = error as { status?: unknown; errorId?: unknown; errors?: unknown };
  const errors = record.errors as { field?: unknown; detail?: unknown } | undefined;
  return {
    status: typeof record.status === 'number' ? record.status : undefined,
    errorId: typeof record.errorId === 'string' ? record.errorId : undefined,
    field: typeof errors?.field === 'string' ? errors.field : undefined,
    detail: typeof errors?.detail === 'string' ? errors.detail : undefined,
  };
}

function failureOf(error: unknown): NotifyMeFormFailureReason {
  const problem = problemOf(error);
  if (problem.errorId === 'MARKETING_WAITLIST_IN_STOCK') return 'in-stock';
  if (problem.errorId === 'MARKETING_WAITLIST_DROP_LAUNCHED') return 'launched';
  if (problem.errorId === 'MARKETING_WAITLIST_CLOSED') return 'closed';
  if (problem.status === 429) return 'rate-limited';
  if (problem.status === 400) return problem.field === 'turnstileToken' ? 'spam-check' : 'refused';
  return 'unavailable';
}

function showFailure(reason: NotifyMeFormFailureReason, error: unknown): void {
  const problem = problemOf(error);
  if (reason === 'closed') closed.value = true;
  else if (reason === 'in-stock' || reason === 'launched') inStock.value = true;
  else if (reason === 'refused' && problem.field === 'email') {
    emailError.value = m.value.formInvalidEmail;
  } else if (reason === 'spam-check') {
    formError.value = problem.detail ?? m.value.formSpamCheckRequired;
  } else {
    formError.value = {
      refused: m.value.formRefused,
      'rate-limited': m.value.formRateLimited,
      unavailable: m.value.formUnavailable,
    }[reason as 'refused' | 'rate-limited' | 'unavailable'];
  }
}

async function onSubmit({ event }: { event: SubmitEvent }): Promise<void> {
  event.preventDefault();
  formError.value = undefined;
  if (submitting.value || !notice.value?.version || !checkEmail()) return;
  const token = turnstile.token.value;
  if (turnstileKey.value !== null && token === null) {
    formError.value = turnstile.failed.value
      ? m.value.formSpamCheckFailed
      : m.value.formSpamCheckRequired;
    return;
  }
  submitting.value = true;
  const address = email.value.trim();
  try {
    await props.client.waitlists.join({
      productId: props.productId,
      ...(props.dropId ? { dropId: props.dropId } : { variantId: props.variantId }),
      email: address,
      locale: props.locale,
      pagePath: props.pagePath ?? window.location.pathname,
      noticeVersion: notice.value.version,
      newsletter: newsletter.value,
      ...(token ? { turnstileToken: token } : {}),
      ...(honeypot.value ? { hp: honeypot.value } : {}),
    });
    done.value = { status: 'pending', email: address, newsletter: newsletter.value };
    emit('success', done.value);
    await nextTick();
    successRoot.value?.focus();
  } catch (cause) {
    turnstile.reset();
    const reason = failureOf(cause);
    showFailure(reason, cause);
    emit('error', { reason, cause });
  } finally {
    submitting.value = false;
  }
}

const successTitle = computed(() => m.value.formPendingTitle);
const successMessage = computed(() =>
  props.dropId ? m.value.notifyMeDropPendingMessage : m.value.notifyMePendingMessage
);
const inStockText = computed(() =>
  props.dropId ? m.value.notifyMeDropOpen : m.value.notifyMeInStock
);
const submitText = computed(() => props.submitLabel ?? m.value.notifyMeSubmit);
const headingText = computed(() =>
  props.heading === null
    ? undefined
    : (props.heading ?? (props.dropId ? m.value.notifyMeDropHeading : m.value.notifyMeHeading))
);

const dropLine = computed(() => {
  if (!props.dropId) return undefined;
  const quantity =
    props.quantity !== undefined && props.quantity > 0
      ? numberFormat(props.locale).format(props.quantity)
      : undefined;
  const launch = props.launchAt ? new Date(props.launchAt) : undefined;
  const opens = launch && !Number.isNaN(launch.getTime()) ? launch : undefined;
  if (!quantity && !opens) return undefined;
  const day =
    opens && dateTimeFormat(props.locale, { day: 'numeric', month: 'short' }).format(opens);
  const time =
    opens &&
    dateTimeFormat(props.locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
      opens
    );
  return m.value.notifyMeDropLine(quantity, day, time);
});
const dropLineClass = computed(() => [
  'eldra:text-body eldra:text-text eldra:font-medium',
  props.classes?.dropLine,
]);

const sentenceClass = computed(() => [
  'eldra:text-body-sm eldra:text-muted',
  props.classes?.sentence,
]);
const layoutClasses = computed(() => ({
  heading: props.classes?.heading,
  errorSummary: props.classes?.error,
}));
const fieldClasses = computed(() => ({ error: props.classes?.error }));
const controlClasses = computed(() => ({ control: props.classes?.control }));
const turnstileClass = computed(() => props.classes?.turnstile);
const noticeClass = computed(() => [
  'eldra:text-body eldra:text-text eldra:rounded-md eldra:border eldra:border-border eldra:p-3',
  props.classes?.inStock,
]);
const successClass = computed(() => [
  'eldra:grid eldra:gap-1 eldra:focus:outline-none',
  props.classes?.success,
]);
const successTitleClass = computed(() => [
  'eldra:text-body eldra:text-text eldra:font-semibold',
  props.classes?.successTitle,
]);
const successMessageClass = computed(() => [
  'eldra:text-body eldra:text-muted',
  props.classes?.successMessage,
]);
const changeEmailClass = computed(() => ['eldra:justify-self-start', props.classes?.changeEmail]);
</script>

<template>
  <div v-if="shown" data-eldra-ui :data-eldra-scope="eldra.scope" data-part="root">
    <p
      v-if="inStock"
      :data-eldra-scope="eldra.scope"
      data-part="inStock"
      role="status"
      :class="noticeClass"
    >
      {{ inStockText }}
    </p>

    <div
      v-else-if="done"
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
        :email="done.email"
        :newsletter="done.newsletter"
        :title="successTitle"
        :message="successMessage"
        :reset="startOver"
      >
        <p data-part="successTitle" :class="successTitleClass">{{ successTitle }}</p>
        <p data-part="successMessage" :class="successMessageClass">
          {{ m.notifyMePendingSentTo }} <strong>{{ done.email }}</strong
          >. {{ successMessage }}
        </p>
        <p v-if="done.newsletter" data-part="successNewsletter" :class="successMessageClass">
          {{ m.notifyMePendingNewsletter }}
        </p>
        <Button
          type="button"
          variant="link"
          data-part="changeEmail"
          :class="changeEmailClass"
          @click="startOver"
        >
          {{ m.notifyMeChangeEmail }}
        </Button>
      </slot>
    </div>

    <FormLayout
      v-else
      :heading="headingText"
      :heading-level="headingLevel"
      :aria-label="submitText"
      :submitting="submitting"
      :class="classes?.form"
      :classes="layoutClasses"
      @submit="onSubmit"
    >
      <template v-if="formError" #errorSummary>
        <p :data-eldra-scope="eldra.scope" class="eldra:m-0">{{ formError }}</p>
      </template>

      <p
        v-if="dropLine"
        :data-eldra-scope="eldra.scope"
        data-part="dropLine"
        :class="dropLineClass"
      >
        {{ dropLine }}
      </p>

      <p
        v-if="sentence"
        :id="sentenceId"
        :data-eldra-scope="eldra.scope"
        data-part="sentence"
        :class="sentenceClass"
      >
        {{ sentence }}
      </p>

      <FieldWrapper
        :id="emailId"
        :label="m.notifyMeEmailLabel"
        required
        :error="emailError"
        :class="classes?.field"
        :classes="fieldClasses"
      >
        <Input
          v-model="email"
          type="email"
          inputmode="email"
          autocomplete="email"
          name="email"
          :aria-describedby="sentence ? sentenceId : undefined"
          :classes="controlClasses"
        />
      </FieldWrapper>

      <Checkbox
        v-if="newsletterLabel"
        v-model="newsletter"
        name="newsletter"
        :class="classes?.newsletter"
      >
        {{ newsletterLabel }}
      </Checkbox>

      <!-- Hidden from people and assistive technology; only a bot fills it. -->
      <div :data-eldra-scope="eldra.scope" class="eldra:sr-only" aria-hidden="true" inert>
        <input v-model="honeypot" type="text" name="website" tabindex="-1" autocomplete="off" />
      </div>

      <div
        v-if="turnstileKey"
        :ref="setTurnstileRoot"
        :data-eldra-scope="eldra.scope"
        data-part="turnstile"
        :class="turnstileClass"
      />

      <template #actions>
        <Button
          type="submit"
          variant="primary"
          block
          :label="m.formSubmitting"
          :class="classes?.submit"
        >
          {{ submitText }}
        </Button>
      </template>
    </FormLayout>
  </div>
</template>
