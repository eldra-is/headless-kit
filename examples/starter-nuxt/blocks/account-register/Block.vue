<script setup lang="ts">
/**
 * Create account: name and email, Cloudflare Turnstile, then `POST /_eldra/account/register`. The
 * platform answers the same whatever the address (it never says whether one has an account), so
 * the success panel is worded for both, and the mail does the rest: a link to verify the address
 * and set a password, or a note that the address already has an account.
 *
 * Without the platform's Turnstile site key (`accountTurnstileSiteKey`, README) the platform would
 * refuse every submission, so the block says registration is unavailable instead of drawing a form
 * that cannot work. The same on a host that cannot sign anyone in.
 */
import { computed, nextTick, reactive, ref } from 'vue';
import {
  Button,
  Container,
  EditorPlaceholder,
  FieldWrapper,
  FormLayout,
  Input,
  Link,
  Notice,
  Section,
  type FormLayoutSubmitPayload,
} from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAccount } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useTurnstile } from '../../app/composables/useTurnstile';
import { useUiId } from '../../app/composables/useUiId';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { ACCOUNT_PATHS } from '../../app/storefront/account';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'account-register'> }>();
const { data } = useBlockData(props, 'account-register');
const { t } = useI18n();
const editing = useEditing();
const { account, phase } = useAccount();
const uid = useUiId();
const headingId = `account-register-heading-${uid}`;
const fieldId = (name: string): string => `account-register-${uid}-${name}`;

const heading = computed(() => authorText(data.value.heading));
const text = computed(() => authorText(data.value.text));
const showSignIn = computed(() => data.value.showSignInLink !== false);
/** The same on the server and in the browser, so the prerendered form and the hydrated one match. */
const siteKey = computed(() => account.registrationSiteKey);

type Field = 'firstName' | 'lastName' | 'email';
const FIELDS: Field[] = ['firstName', 'lastName', 'email'];
const LIMITS: Record<Field, number> = { firstName: 100, lastName: 100, email: 254 };
const values = reactive<Record<Field, string>>({ firstName: '', lastName: '', email: '' });
const errors = reactive<Record<Field, string | undefined>>({
  firstName: undefined,
  lastName: undefined,
  email: undefined,
});
const formError = ref('');
const submitting = ref(false);
const sentTo = ref<string | null>(null);
const statusEl = ref<HTMLElement | null>(null);

const turnstileRoot = ref<HTMLElement | null>(null);
const turnstileKey = computed(() =>
  sentTo.value === null && phase.value !== 'unavailable' ? siteKey.value : null
);
const turnstile = useTurnstile(turnstileKey, turnstileRoot);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(field: Field): string | undefined {
  const value = values[field].trim();
  if (value === '') return t(`account.register.${field}Required`);
  if (value.length > LIMITS[field]) return t('account.register.tooLong', { max: LIMITS[field] });
  if (field === 'email' && !EMAIL.test(value)) return t('account.register.emailInvalid');
  return undefined;
}

function setValue(field: Field, value: string): void {
  values[field] = value;
  errors[field] = undefined;
}

async function onSubmit(payload: FormLayoutSubmitPayload): Promise<void> {
  payload.event.preventDefault();
  if (submitting.value) return;
  formError.value = '';
  for (const field of FIELDS) errors[field] = check(field);
  const firstInvalid = FIELDS.find((field) => errors[field] !== undefined);
  if (firstInvalid !== undefined) {
    await nextTick();
    document.getElementById(fieldId(firstInvalid))?.focus();
    return;
  }
  const token = turnstile.token.value;
  if (token === null) {
    formError.value = turnstile.failed.value
      ? t('form.turnstileFailed')
      : t('form.turnstileRequired');
    return;
  }
  submitting.value = true;
  const result = await account.register({
    email: values.email.trim(),
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    turnstileToken: token,
  });
  submitting.value = false;
  turnstile.reset();
  if (result.ok) {
    sentTo.value = values.email.trim();
    await nextTick();
    statusEl.value?.focus();
    return;
  }
  formError.value =
    result.reason === 'too-soon' ? t('account.register.tooSoon') : t('account.register.failed');
}
</script>

<template>
  <Section spacing="md" :labelled-by="headingId">
    <Container width="narrow">
      <div class="border-border bg-surface mx-auto grid max-w-[32rem] gap-5 rounded-lg border p-6">
        <h1 :id="headingId" class="font-heading text-text text-h3 leading-tight font-bold">
          {{ heading || t('account.register.title') }}
        </h1>

        <EditorPlaceholder
          v-if="editing"
          :label="t('account.editorHintLabel')"
          :help="t('account.editorHintHelp')"
        />

        <p v-if="phase === 'signed-in'" class="text-text">
          {{ t('account.register.alreadySignedIn') }}
          <Link :href="ACCOUNT_PATHS.profile" :as="EldraRouterLink">
            {{ t('account.signInBlock.goToAccount') }}
          </Link>
        </p>

        <Notice
          v-else-if="phase === 'unavailable'"
          tone="info"
          :heading-level="2"
          :title="t('account.unavailableTitle')"
          :text="t('account.unavailableText')"
          data-account-state="unavailable"
        />

        <Notice
          v-else-if="siteKey === null"
          tone="info"
          :heading-level="2"
          :title="t('account.register.unavailableTitle')"
          :text="t('account.register.unavailableText')"
          data-account-state="registration-unavailable"
        />

        <div
          v-else-if="sentTo !== null"
          ref="statusEl"
          role="status"
          tabindex="-1"
          class="border-border bg-background flex items-start gap-3 rounded-lg border p-5"
        >
          <EldraIcon name="mail" size="lg" class="text-success shrink-0" aria-hidden="true" />
          <div class="grid gap-1">
            <p class="font-semibold">{{ t('account.register.successTitle') }}</p>
            <p class="text-muted">{{ t('account.register.successText', { email: sentTo }) }}</p>
          </div>
        </div>

        <template v-else>
          <p class="text-muted">{{ text || t('account.register.text') }}</p>
          <FormLayout
            novalidate
            layout="single"
            :aria-label="heading || t('account.register.title')"
            :submitting="submitting"
            @submit="onSubmit"
          >
            <template v-if="formError" #errorSummary>
              <p class="font-medium">{{ formError }}</p>
            </template>
            <FieldWrapper
              :id="fieldId('firstName')"
              :label="t('account.register.firstName')"
              required
              :error="errors.firstName"
            >
              <Input
                :model-value="values.firstName"
                name="firstName"
                autocomplete="given-name"
                @update:model-value="setValue('firstName', $event)"
              />
            </FieldWrapper>
            <FieldWrapper
              :id="fieldId('lastName')"
              :label="t('account.register.lastName')"
              required
              :error="errors.lastName"
            >
              <Input
                :model-value="values.lastName"
                name="lastName"
                autocomplete="family-name"
                @update:model-value="setValue('lastName', $event)"
              />
            </FieldWrapper>
            <FieldWrapper
              :id="fieldId('email')"
              :label="t('account.register.email')"
              required
              :error="errors.email"
            >
              <Input
                :model-value="values.email"
                type="email"
                name="email"
                autocomplete="email"
                inputmode="email"
                @update:model-value="setValue('email', $event)"
              />
            </FieldWrapper>
            <div ref="turnstileRoot" data-account-turnstile />
            <template #actions>
              <Button
                type="submit"
                variant="primary"
                block
                :loading="submitting"
                :label="t('account.register.submitting')"
              >
                {{ t('account.register.submit') }}
              </Button>
            </template>
          </FormLayout>
        </template>

        <p
          v-if="showSignIn && phase !== 'signed-in' && phase !== 'unavailable'"
          class="text-body-sm text-muted"
        >
          {{ t('account.register.signInPrompt') }}
          <Link :href="ACCOUNT_PATHS.signIn" :as="EldraRouterLink">{{ t('account.signIn') }}</Link>
        </p>
      </div>
    </Container>
  </Section>
</template>
