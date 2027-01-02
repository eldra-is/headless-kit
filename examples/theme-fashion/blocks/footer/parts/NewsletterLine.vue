<script setup lang="ts">
/** One address and one button on a line: the form of the Forms page that signs people up. */
import { computed, nextTick, ref } from 'vue';
import { Button, FieldWrapper } from '@eldrajs/ui';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import FormHoneypot from '../../../app/components/FormHoneypot.vue';
import { useForms } from '../../../app/composables/useForms';
import { useFormSpam } from '../../../app/composables/useFormSpam';
import { useUiId } from '../../../app/composables/useUiId';
import { authorText } from '../../../app/utils/authorText';
import { plainText } from '../../../app/utils/plainText';

const props = defineProps<{ formKey?: string; heading?: string }>();
const { t } = useI18n();
const forms = useForms();
const key = computed(() => plainText(props.formKey) || 'newsletter');
const {
  honeypot,
  honeypotField,
  siteKey,
  consentSentence,
  turnstileRoot,
  challenge,
  signals,
  reset,
} = useFormSpam(key);

const headingId = `newsletter-${useUiId()}`;
const consentId = `${headingId}-consent`;
const root = ref<HTMLElement | null>(null);
const refusal = ref('');
const errors = computed((): Record<string, string> =>
  refusal.value === '' ? {} : { email: refusal.value }
);
const sending = ref(false);
const sent = ref(false);
const wording = computed(() => ({
  required: t('newsletter.invalidEmail'),
  email: t('newsletter.invalidEmail'),
}));

async function focusOn(selector: string): Promise<void> {
  await nextTick();
  root.value?.querySelector<HTMLElement>(selector)?.focus();
}
async function send(values: FormValues): Promise<void> {
  if (sending.value) return;
  refusal.value = challenge() ?? '';
  if (refusal.value !== '') return focusOn('input');
  sending.value = true;
  const answer = await forms.submit(key.value, {
    values: { email: String(values.email ?? '').trim() },
    ...signals(),
  });
  sending.value = false;
  reset();
  sent.value = answer.ok;
  if (answer.ok) return focusOn('[role=status]');
  refusal.value =
    answer.reason === 'invalid'
      ? (answer.errors.email?.[0] ?? t('newsletter.invalidEmail'))
      : t('newsletter.failed');
  await focusOn('input');
}
</script>

<template>
  <section ref="root" :aria-labelledby="headingId">
    <h2 :id="headingId" class="text-h2 mb-5">
      {{ authorText(heading) ? heading : t('newsletter.heading') }}
    </h2>
    <Form
      v-if="!sent"
      :submitting="sending"
      :summary="false"
      :api-errors="errors"
      class="max-w-96"
      @submit="send"
    >
      <template #default="{ errors: shown }">
        <div>
          <div class="on-line flex items-end">
            <FieldWrapper
              :required-mark="false"
              :label="t('newsletter.email')"
              :classes="{ label: 'sr-only', error: 'sr-only' }"
              class="min-w-0 flex-1"
            >
              <FieldInput
                name="email"
                type="email"
                autocomplete="email"
                rules="required|email"
                :rule-messages="wording"
                :placeholder="t('newsletter.email')"
                :classes="{
                  control: 'h-12 placeholder:text-inherit placeholder:opacity-80',
                }"
              />
            </FieldWrapper>
            <Button type="submit" variant="ghost" class="underline-hover px-1" :loading="sending">{{
              t('newsletter.send')
            }}</Button>
          </div>
          <p
            v-if="shown.email"
            aria-hidden="true"
            class="mt-3 flex items-start gap-1.5 font-medium"
          >
            <EldraIcon name="alert-circle" size="sm" class="mt-0.5 shrink-0" />{{ shown.email }}
          </p>
        </div>
        <FormHoneypot v-model="honeypot" :name="honeypotField" />
        <div v-if="siteKey" ref="turnstileRoot" />
        <p v-if="consentSentence" :id="consentId">{{ consentSentence }}</p>
      </template>
    </Form>
    <p v-if="sent" role="status" tabindex="-1" class="max-w-96 outline-none">
      {{ t('newsletter.sent') }}
    </p>
  </section>
</template>
