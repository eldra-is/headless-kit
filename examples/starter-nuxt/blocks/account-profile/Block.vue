<script setup lang="ts">
/**
 * Account details (`/account`): who is signed in and what they can do about it. Names and, for a
 * consumer, the phone are edited in place; the password is never typed here, the platform mails a
 * link to set one, and only a business login has one (a personal login signs in with an emailed
 * code, `signInMethod: 'CODE'`; a platform that does not say keeps the section); sign out ends this browser's session, sign out everywhere every session of the
 * login; delete erases a consumer's account behind a confirmation. Every write that ends the
 * session sends the visitor to the home page.
 *
 * Nothing of the person is prerendered: the static file is `AccountGate`'s loading line, and the
 * profile is read after mount.
 */
import { computed, nextTick, reactive, ref, watch } from 'vue';
import {
  Badge,
  Button,
  Container,
  Dialog,
  EditorPlaceholder,
  FieldWrapper,
  FormLayout,
  Input,
  Section,
  VisuallyHidden,
  type FormLayoutSubmitPayload,
} from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAccount } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import AccountGate from '../../app/components/AccountGate.vue';
import AccountNav from '../../app/components/AccountNav.vue';
import type { AccountProfile } from '../../app/storefront/account';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'account-profile'> }>();
const { data } = useBlockData(props, 'account-profile');
const { t } = useI18n();
const editing = useEditing();
const { account, phase, returnTo, retry } = useAccount();
const uid = useUiId();
const headingId = `account-profile-heading-${uid}`;
const fieldId = (name: string): string => `account-profile-${uid}-${name}`;

const heading = computed(() => authorText(data.value.heading));
const showDelete = computed(() => data.value.showDelete !== false);
const signInHref = computed(() => account.signInHref(returnTo.value));

const profile = ref<AccountProfile | null>(null);
const loadFailed = ref(false);
const announcement = ref('');

async function loadProfile(): Promise<void> {
  loadFailed.value = false;
  const result = await account.profile();
  if (result.ok) profile.value = result.data;
  else if (result.reason !== 'signed-out') loadFailed.value = true;
}
watch(
  phase,
  (value) => {
    if (value === 'signed-in' && profile.value === null) void loadProfile();
  },
  { immediate: true }
);

const hasPassword = computed(() => profile.value?.signInMethod !== 'CODE');
const fullName = computed(() =>
  [profile.value?.firstName, profile.value?.lastName].filter(Boolean).join(' ')
);
const company = computed(() => {
  const active = profile.value?.activeCustomer;
  return active && active.type !== 'PERSON' ? active.name : null;
});

// --- edit details -----------------------------------------------------------------------------

const editingDetails = ref(false);
const form = reactive({ firstName: '', lastName: '', phone: '' });
const formErrors = reactive<{ firstName?: string; lastName?: string; phone?: string }>({});
const formError = ref('');
const saving = ref(false);
const editButton = ref<InstanceType<typeof Button> | null>(null);

async function startEdit(): Promise<void> {
  if (profile.value === null) return;
  form.firstName = profile.value.firstName;
  form.lastName = profile.value.lastName;
  form.phone = profile.value.phone;
  formErrors.firstName = undefined;
  formErrors.lastName = undefined;
  formErrors.phone = undefined;
  formError.value = '';
  editingDetails.value = true;
  await nextTick();
  document.getElementById(fieldId('firstName'))?.focus();
}

async function stopEdit(): Promise<void> {
  editingDetails.value = false;
  await nextTick();
  (editButton.value?.$el as HTMLElement | undefined)?.focus();
}

async function saveDetails(payload: FormLayoutSubmitPayload): Promise<void> {
  payload.event.preventDefault();
  if (saving.value || profile.value === null) return;
  formErrors.firstName =
    form.firstName.trim() === '' ? t('account.profile.firstNameRequired') : undefined;
  formErrors.lastName =
    form.lastName.trim() === '' ? t('account.profile.lastNameRequired') : undefined;
  if (formErrors.firstName || formErrors.lastName) {
    await nextTick();
    document.getElementById(fieldId(formErrors.firstName ? 'firstName' : 'lastName'))?.focus();
    return;
  }
  saving.value = true;
  formError.value = '';
  const result = await account.updateProfile({
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    ...(profile.value.phoneEditable ? { phone: form.phone.trim() } : {}),
  });
  saving.value = false;
  if (result.ok) {
    profile.value = result.data;
    announcement.value = t('account.profile.saved');
    await stopEdit();
    return;
  }
  if (result.reason === 'invalid' && result.field === 'phone') {
    formErrors.phone = t('account.profile.invalid');
    return;
  }
  formError.value =
    result.reason === 'invalid' ? t('account.profile.invalid') : t('account.profile.saveFailed');
}

// --- password -------------------------------------------------------------------------------

const passwordBusy = ref(false);
const passwordMessage = ref('');
const passwordFailed = ref(false);
async function sendPasswordMail(): Promise<void> {
  if (passwordBusy.value) return;
  passwordBusy.value = true;
  const result = await account.requestPasswordMail();
  passwordBusy.value = false;
  passwordFailed.value = !result.ok && result.reason !== 'too-soon';
  passwordMessage.value = result.ok
    ? t('account.profile.passwordSent', { email: profile.value?.email ?? '' })
    : result.reason === 'too-soon'
      ? t('account.profile.passwordTooSoon')
      : t('account.profile.passwordFailed');
}

// --- sign out ---------------------------------------------------------------------------------

const signingOut = ref<'here' | 'everywhere' | null>(null);
const signOutError = ref('');
async function signOut(where: 'here' | 'everywhere'): Promise<void> {
  if (signingOut.value !== null) return;
  signingOut.value = where;
  signOutError.value = '';
  const result = where === 'here' ? await account.signOut() : await account.signOutEverywhere();
  signingOut.value = null;
  if (result.ok) window.location.assign('/');
  else signOutError.value = t('account.profile.signOutFailed');
}

// --- delete -----------------------------------------------------------------------------------

const confirmOpen = ref(false);
const deleting = ref(false);
const deleteError = ref('');
const DELETE_REFUSALS: Record<string, string> = {
  ACCOUNT_DELETE_BUSINESS_LOGIN: 'account.profile.deleteBusiness',
  ACCOUNT_DELETE_SHARED_CUSTOMER: 'account.profile.deleteShared',
  ACCOUNT_DELETE_BLOCKED: 'account.profile.deleteBlocked',
};
async function deleteAccount(): Promise<void> {
  if (deleting.value) return;
  deleting.value = true;
  deleteError.value = '';
  const result = await account.deleteAccount();
  deleting.value = false;
  if (result.ok) {
    window.location.assign('/');
    return;
  }
  confirmOpen.value = false;
  const key = result.errorId ? DELETE_REFUSALS[result.errorId] : undefined;
  deleteError.value = t(key ?? 'account.profile.deleteFailed');
}

const CARD = 'border-border bg-surface grid gap-4 rounded-lg border p-6';
</script>

<template>
  <Section spacing="md" :labelled-by="headingId">
    <Container width="content">
      <h1
        :id="headingId"
        class="font-heading text-text @tablet:text-h2 mb-6 text-[1.625rem] leading-[1.15] font-bold"
      >
        {{ heading || t('account.profile.title') }}
      </h1>

      <EditorPlaceholder
        v-if="editing"
        class="mb-6"
        :label="t('account.editorHintLabel')"
        :help="t('account.editorHintHelp')"
      />

      <AccountGate :phase="phase" :sign-in-href="signInHref" @retry="retry">
        <AccountNav current="profile" />
        <VisuallyHidden as="p" role="status">{{ announcement }}</VisuallyHidden>

        <p v-if="profile === null && !loadFailed" role="status" class="text-muted">
          {{ t('account.loading') }}
        </p>
        <p v-else-if="profile === null" role="alert" class="text-danger">
          {{ t('account.errorTitle') }}
        </p>

        <div v-else class="grid gap-6" data-account-profile>
          <section :class="CARD" :aria-labelledby="`${headingId}-details`">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 :id="`${headingId}-details`" class="text-h4 text-text font-semibold">
                {{ t('account.profile.details') }}
              </h2>
              <Badge
                v-if="company"
                tone="neutral"
                :label="t('account.profile.buyingFor', { name: company })"
              />
            </div>

            <FormLayout
              v-if="editingDetails"
              novalidate
              layout="two"
              :aria-label="t('account.profile.edit')"
              :submitting="saving"
              @submit="saveDetails"
            >
              <template v-if="formError" #errorSummary>
                <p class="font-medium">{{ formError }}</p>
              </template>
              <FieldWrapper
                :id="fieldId('firstName')"
                :label="t('account.profile.firstName')"
                required
                :error="formErrors.firstName"
              >
                <Input
                  v-model="form.firstName"
                  name="firstName"
                  autocomplete="given-name"
                  @update:model-value="formErrors.firstName = undefined"
                />
              </FieldWrapper>
              <FieldWrapper
                :id="fieldId('lastName')"
                :label="t('account.profile.lastName')"
                required
                :error="formErrors.lastName"
              >
                <Input
                  v-model="form.lastName"
                  name="lastName"
                  autocomplete="family-name"
                  @update:model-value="formErrors.lastName = undefined"
                />
              </FieldWrapper>
              <FieldWrapper
                :id="fieldId('phone')"
                :label="t('account.profile.phone')"
                optional
                :help="profile.phoneEditable ? undefined : t('account.profile.phoneNotEditable')"
                :error="formErrors.phone"
              >
                <Input
                  v-model="form.phone"
                  type="tel"
                  name="phone"
                  autocomplete="tel"
                  :readonly="!profile.phoneEditable"
                  @update:model-value="formErrors.phone = undefined"
                />
              </FieldWrapper>
              <template #actions>
                <Button
                  type="button"
                  variant="ghost"
                  :label="t('account.profile.cancel')"
                  @click="stopEdit"
                />
                <Button
                  type="submit"
                  variant="primary"
                  :loading="saving"
                  :label="t('account.profile.save')"
                />
              </template>
            </FormLayout>

            <template v-else>
              <dl class="@tablet:grid-cols-3 m-0 grid gap-4">
                <div>
                  <dt class="text-body-sm text-muted">{{ t('account.profile.name') }}</dt>
                  <dd class="text-text m-0">{{ fullName }}</dd>
                </div>
                <div>
                  <dt class="text-body-sm text-muted">{{ t('account.profile.email') }}</dt>
                  <dd class="text-text m-0 break-all">{{ profile.email }}</dd>
                </div>
                <div>
                  <dt class="text-body-sm text-muted">{{ t('account.profile.phone') }}</dt>
                  <dd class="text-text m-0">{{ profile.phone || t('account.profile.noPhone') }}</dd>
                </div>
              </dl>
              <div>
                <Button
                  ref="editButton"
                  type="button"
                  variant="outline"
                  :label="t('account.profile.edit')"
                  @click="startEdit"
                />
              </div>
            </template>
          </section>

          <section
            v-if="hasPassword"
            :class="CARD"
            :aria-labelledby="`${headingId}-password`"
            data-account-password
          >
            <h2 :id="`${headingId}-password`" class="text-h4 text-text font-semibold">
              {{ t('account.profile.passwordTitle') }}
            </h2>
            <p class="text-muted">{{ t('account.profile.passwordText') }}</p>
            <div>
              <Button
                type="button"
                variant="outline"
                :loading="passwordBusy"
                :label="t('account.profile.passwordButton')"
                @click="sendPasswordMail"
              />
            </div>
            <p
              v-if="passwordMessage"
              :role="passwordFailed ? 'alert' : 'status'"
              :class="passwordFailed ? 'text-danger' : 'text-text'"
            >
              {{ passwordMessage }}
            </p>
          </section>

          <section :class="CARD" :aria-labelledby="`${headingId}-sessions`">
            <h2 :id="`${headingId}-sessions`" class="text-h4 text-text font-semibold">
              {{ t('account.profile.sessionsTitle') }}
            </h2>
            <p class="text-muted">{{ t('account.profile.sessionsText') }}</p>
            <div class="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                :loading="signingOut === 'here'"
                :label="t('account.profile.signOut')"
                @click="signOut('here')"
              />
              <Button
                type="button"
                variant="outline"
                :loading="signingOut === 'everywhere'"
                :label="t('account.profile.signOutEverywhere')"
                @click="signOut('everywhere')"
              />
            </div>
            <p v-if="signOutError" role="alert" class="text-danger">{{ signOutError }}</p>
          </section>

          <section v-if="showDelete" :class="CARD" :aria-labelledby="`${headingId}-delete`">
            <h2 :id="`${headingId}-delete`" class="text-h4 text-text font-semibold">
              {{ t('account.profile.deleteTitle') }}
            </h2>
            <p class="text-muted">{{ t('account.profile.deleteText') }}</p>
            <div>
              <Button
                type="button"
                variant="danger"
                :label="t('account.profile.deleteButton')"
                @click="confirmOpen = true"
              />
            </div>
            <p v-if="deleteError" role="alert" class="text-danger">{{ deleteError }}</p>
          </section>
        </div>
      </AccountGate>

      <Dialog
        v-model="confirmOpen"
        size="sm"
        :title="t('account.profile.deleteConfirmTitle')"
        :description="t('account.profile.deleteConfirmText')"
      >
        <template #footer>
          <Button
            type="button"
            variant="ghost"
            :label="t('account.profile.cancel')"
            @click="confirmOpen = false"
          />
          <Button
            type="button"
            variant="danger"
            :loading="deleting"
            :label="t('account.profile.deleteConfirm')"
            data-account-delete-confirm
            @click="deleteAccount"
          />
        </template>
      </Dialog>
    </Container>
  </Section>
</template>
