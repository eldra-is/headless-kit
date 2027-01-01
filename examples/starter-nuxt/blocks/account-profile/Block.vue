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
 *
 * Saved cards are the person's own, saved on the payment page when they paid signed in: each with
 * its brand, last four and expiry, removed behind a confirmation. A removal the provider did not
 * make (`PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE`) keeps the card and says try again; one already
 * gone (`PAYMENT_SAVED_CARD_NOT_FOUND`) reloads the list. Where the shop has no saved cards to list
 * (the read answers unavailable or the platform has no such route) the section is left out.
 *
 * Deleting the account and removing a card need a sign-in from the last 15 minutes. An older one is
 * refused as `reauth`: the person is sent to sign in again and, back on this page, the same
 * confirmation opens again with a note saying why they were asked (`./accountReauth.ts` keeps the
 * action in this tab meanwhile). Refused again right after that, it says so instead of looping.
 */
import { computed, nextTick, ref, watch } from 'vue';
import {
  Badge,
  Button,
  Container,
  Dialog,
  EditorPlaceholder,
  FieldWrapper,
  Section,
  VisuallyHidden,
} from '@eldrajs/ui';
import { isValidPhone } from '@eldrajs/ui/phone';
import { FieldPhoneInput } from '@eldrajs/ui/phone/vee-validate';
import { FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { useI18n } from 'vue-i18n';
import { useAccount } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useRegion } from '../../app/composables/useRegionalFormat';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import AccountGate from '../../app/components/AccountGate.vue';
import AccountNav from '../../app/components/AccountNav.vue';
import EldraIcon from '../../app/components/EldraIcon.vue';
import {
  cardBrandName,
  cardExpiry,
  type AccountCard,
  type AccountProfile,
} from '../../app/storefront/account';
import {
  ACCOUNT_REAUTH_WINDOW_MS,
  rememberReauth,
  takeReauth,
  type AccountReauthAction,
} from '../../app/storefront/accountReauth';
import { authorText } from '../../app/utils/authorText';
import { phoneText } from '../../app/utils/phoneText';

const props = defineProps<{ entry: EldraBlockEntry<'account-profile'> }>();
const { data } = useBlockData(props, 'account-profile');
const { t, locale } = useI18n();
const shopCountry = useRegion()?.countryCode || 'IS';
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

// --- a fresh sign-in --------------------------------------------------------------------------

/** The action this page was left for a fresh sign-in, still to offer again. */
const resuming = ref<AccountReauthAction | null>(null);
/** The confirmation that opened again after a fresh sign-in, for its note. */
const reoffered = ref<AccountReauthAction['action'] | null>(null);
let resumeRead = false;
let reauthedAt: number | null = null;

/**
 * Sends the person to sign in again for `pending`. False, and nothing sent, when they came back from
 * one moments ago: a refusal then will not go away by signing in once more.
 */
function signInAgain(pending: AccountReauthAction): boolean {
  if (reauthedAt !== null && Date.now() - reauthedAt < ACCOUNT_REAUTH_WINDOW_MS) return false;
  rememberReauth(window.location.pathname, pending);
  window.location.assign(account.reauthHref(returnTo.value, profile.value?.email));
  return true;
}

function resume(): void {
  const pending = resuming.value;
  if (pending === null || profile.value === null) return;
  if (pending.action === 'delete-account') {
    resuming.value = null;
    if (!showDelete.value) return;
    reoffered.value = 'delete-account';
    deleteError.value = '';
    confirmOpen.value = true;
    return;
  }
  if (cards.value === null) {
    if (cardsFailed.value || cardsHidden.value) resuming.value = null;
    return;
  }
  resuming.value = null;
  if (pending.action !== 'remove-card') return;
  const card = cards.value.find((entry) => entry.id === pending.cardId);
  if (card === undefined) return;
  reoffered.value = 'remove-card';
  removingCard.value = card;
  cardError.value = '';
  cardConfirmOpen.value = true;
  void nextTick(() => {
    cardReturnFocus =
      [
        ...(cardsList.value?.querySelectorAll<HTMLElement>('[data-account-card-remove]') ?? []),
      ].find((button) => button.dataset.accountCardRemove === card.id) ?? null;
  });
}

async function loadProfile(): Promise<void> {
  loadFailed.value = false;
  const result = await account.profile();
  if (result.ok) profile.value = result.data;
  else if (result.reason !== 'signed-out') loadFailed.value = true;
}
watch(
  phase,
  (value) => {
    if (value !== 'signed-in') return;
    if (!resumeRead) {
      resumeRead = true;
      resuming.value = takeReauth(window.location.pathname);
      if (resuming.value !== null) reauthedAt = Date.now();
    }
    if (profile.value === null) void loadProfile();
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

// --- saved cards ------------------------------------------------------------------------------

const cards = ref<AccountCard[] | null>(null);
const cardsHidden = ref(false);
const cardsFailed = ref(false);
const cardError = ref('');
const cardsHeading = ref<HTMLElement | null>(null);
const cardsList = ref<HTMLElement | null>(null);

async function loadCards(): Promise<void> {
  cardsFailed.value = false;
  const result = await account.cards();
  if (result.ok) {
    cards.value = result.data;
    return;
  }
  if (result.reason === 'unavailable' || result.reason === 'not-found') cardsHidden.value = true;
  else if (result.reason !== 'signed-out') cardsFailed.value = true;
}
watch(
  phase,
  (value) => {
    if (value === 'signed-in' && cards.value === null && !cardsHidden.value) void loadCards();
  },
  { immediate: true }
);

function cardLabel(card: AccountCard): string {
  const brand = cardBrandName(card.brand) ?? t('account.cards.card');
  return card.last4 ? t('account.cards.ending', { brand, last4: card.last4 }) : brand;
}

const removingCard = ref<AccountCard | null>(null);
const cardConfirmOpen = ref(false);
const cardBusy = ref(false);
let cardReturnFocus: HTMLElement | null = null;

function askRemoveCard(card: AccountCard, event: Event): void {
  cardReturnFocus = event.currentTarget as HTMLElement | null;
  removingCard.value = card;
  cardError.value = '';
  cardConfirmOpen.value = true;
}

function onCardDialogClose(): void {
  const target = cardReturnFocus;
  cardReturnFocus = null;
  reoffered.value = null;
  void nextTick(() => target?.focus());
}

async function removeCard(): Promise<void> {
  const card = removingCard.value;
  if (card === null || cardBusy.value) return;
  cardBusy.value = true;
  const result = await account.deleteCard(card.id);
  if (!result.ok && result.reason === 'reauth') {
    // Busy until the page is left, so the confirmation cannot be pressed twice on the way out.
    if (signInAgain({ action: 'remove-card', cardId: card.id })) return;
    cardBusy.value = false;
    cardConfirmOpen.value = false;
    cardError.value = t('account.reauth.failed');
    return;
  }
  cardBusy.value = false;
  const gone = !result.ok && result.errorId === 'PAYMENT_SAVED_CARD_NOT_FOUND';
  if (!result.ok && !gone) {
    cardConfirmOpen.value = false;
    cardError.value = t(
      result.errorId === 'PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE'
        ? 'account.cards.providerUnavailable'
        : 'account.cards.removeFailed'
    );
    return;
  }
  cardReturnFocus = null;
  cardConfirmOpen.value = false;
  announcement.value = gone
    ? t('account.cards.gone')
    : t('account.cards.removed', { card: cardLabel(card) });
  cards.value = cards.value?.filter((entry) => entry.id !== card.id) ?? null;
  await loadCards();
  await nextTick();
  const next = cardsList.value?.querySelector<HTMLElement>('button') ?? cardsHeading.value;
  next?.focus();
}

// --- edit details -----------------------------------------------------------------------------

const editingDetails = ref(false);
/** What the form starts on: the profile as read when Edit was pressed. */
const detailsStart = ref<FormValues>({});
/** The platform's refusal of the phone, under it (the `Form`'s `apiErrors`). */
const fieldRefusals = ref<Record<string, string>>({});
/** A refusal that names no field, in the form's summary. */
const formError = ref('');
const saving = ref(false);
const editButton = ref<InstanceType<typeof Button> | null>(null);

const firstNameMessages = computed(() => ({ required: t('account.profile.firstNameRequired') }));
const lastNameMessages = computed(() => ({ required: t('account.profile.lastNameRequired') }));
/** A number the shop can call, when one is given and the platform lets it be changed here. */
function phoneRule(value: unknown): true | string {
  const phone = typeof value === 'string' ? value : '';
  if (profile.value?.phoneEditable !== true || phone === '') return true;
  return isValidPhone(phone) || t('account.profile.phoneInvalid');
}

async function startEdit(): Promise<void> {
  if (profile.value === null) return;
  detailsStart.value = {
    firstName: profile.value.firstName,
    lastName: profile.value.lastName,
    phone: profile.value.phone,
  };
  fieldRefusals.value = {};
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

async function saveDetails(values: FormValues): Promise<void> {
  if (saving.value || profile.value === null) return;
  const text = (key: string): string => String(values[key] ?? '').trim();
  saving.value = true;
  formError.value = '';
  fieldRefusals.value = {};
  const result = await account.updateProfile({
    firstName: text('firstName'),
    lastName: text('lastName'),
    ...(profile.value.phoneEditable ? { phone: text('phone') } : {}),
  });
  saving.value = false;
  if (result.ok) {
    profile.value = result.data;
    announcement.value = t('account.profile.saved');
    await stopEdit();
    return;
  }
  if (result.reason === 'invalid' && result.field === 'phone') {
    fieldRefusals.value = { phone: t('account.profile.invalid') };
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
const deleteButton = ref<InstanceType<typeof Button> | null>(null);

function onDeleteDialogClose(): void {
  if (reoffered.value !== 'delete-account') return;
  reoffered.value = null;
  // Opened on arrival, by no button: put focus where the person would have opened it from.
  void nextTick(() => (deleteButton.value?.$el as HTMLElement | undefined)?.focus());
}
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
  if (result.ok) {
    window.location.assign('/');
    return;
  }
  if (result.reason === 'reauth' && signInAgain({ action: 'delete-account' })) return;
  deleting.value = false;
  confirmOpen.value = false;
  if (result.reason === 'reauth') {
    deleteError.value = t('account.reauth.failed');
    return;
  }
  const key = result.errorId ? DELETE_REFUSALS[result.errorId] : undefined;
  deleteError.value = t(key ?? 'account.profile.deleteFailed');
}

watch([profile, cards, cardsFailed, cardsHidden, resuming], resume);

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

            <Form
              v-if="editingDetails"
              layout="two"
              :aria-label="t('account.profile.edit')"
              :submitting="saving"
              :initial-values="detailsStart"
              :api-errors="fieldRefusals"
              :summary="false"
              :form-errors="formError ? [formError] : []"
              @submit="saveDetails"
            >
              <template #errorSummary>
                <p class="font-medium">{{ formError }}</p>
              </template>
              <template #default="{ errors }">
                <FieldWrapper
                  :id="fieldId('firstName')"
                  :label="t('account.profile.firstName')"
                  :error="errors.firstName"
                >
                  <FieldInput
                    name="firstName"
                    autocomplete="given-name"
                    rules="required"
                    :rule-messages="firstNameMessages"
                  />
                </FieldWrapper>
                <FieldWrapper
                  :id="fieldId('lastName')"
                  :label="t('account.profile.lastName')"
                  :error="errors.lastName"
                >
                  <FieldInput
                    name="lastName"
                    autocomplete="family-name"
                    rules="required"
                    :rule-messages="lastNameMessages"
                  />
                </FieldWrapper>
                <FieldWrapper
                  :id="fieldId('phone')"
                  :label="t('account.profile.phone')"
                  optional
                  :help="profile.phoneEditable ? undefined : t('account.profile.phoneNotEditable')"
                  :error="errors.phone"
                >
                  <FieldPhoneInput
                    name="phone"
                    :rules="phoneRule"
                    :default-country="shopCountry"
                    :preferred-countries="[shopCountry]"
                    :locale="locale"
                    :readonly="!profile.phoneEditable"
                  />
                </FieldWrapper>
              </template>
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
            </Form>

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
                  <dd class="text-text m-0">
                    {{
                      profile.phone
                        ? phoneText(profile.phone, shopCountry)
                        : t('account.profile.noPhone')
                    }}
                  </dd>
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
            v-if="!cardsHidden"
            :class="CARD"
            :aria-labelledby="`${headingId}-cards`"
            data-account-cards
          >
            <h2
              :id="`${headingId}-cards`"
              ref="cardsHeading"
              tabindex="-1"
              class="text-h4 text-text font-semibold"
            >
              {{ t('account.cards.title') }}
            </h2>
            <p v-if="cards === null && !cardsFailed" class="text-muted">
              {{ t('account.loading') }}
            </p>
            <template v-else-if="cards === null">
              <p role="alert" class="text-danger">{{ t('account.cards.loadFailed') }}</p>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  :label="t('account.retry')"
                  @click="loadCards"
                />
              </div>
            </template>
            <p v-else-if="cards.length === 0" class="text-muted" data-account-cards-empty>
              {{ t('account.cards.empty') }}
            </p>
            <template v-else>
              <p class="text-muted">{{ t('account.cards.text') }}</p>
              <ul
                ref="cardsList"
                role="list"
                :aria-labelledby="`${headingId}-cards`"
                class="m-0 grid list-none gap-3 p-0"
              >
                <li
                  v-for="card in cards"
                  :key="card.id"
                  class="border-border flex flex-wrap items-center justify-between gap-3 rounded-md border p-4"
                  data-account-card
                >
                  <div class="flex items-center gap-3">
                    <EldraIcon name="credit-card" size="lg" class="text-muted" />
                    <div class="grid gap-0.5">
                      <span class="text-text font-medium">{{ cardLabel(card) }}</span>
                      <span v-if="cardExpiry(card)" class="text-body-sm text-muted">
                        {{ t('account.cards.expires', { date: cardExpiry(card) }) }}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    :aria-label="t('account.cards.remove', { card: cardLabel(card) })"
                    :label="t('account.cards.removeShort')"
                    :data-account-card-remove="card.id"
                    @click="askRemoveCard(card, $event)"
                  />
                </li>
              </ul>
            </template>
            <p v-if="cardError" role="alert" class="text-danger">{{ cardError }}</p>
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
                ref="deleteButton"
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
        @close="onDeleteDialogClose"
      >
        <p v-if="reoffered === 'delete-account'" class="text-muted" data-account-reauth-note>
          {{ t('account.reauth.note') }}
        </p>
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

      <Dialog
        v-model="cardConfirmOpen"
        size="sm"
        :title="
          t('account.cards.removeTitle', { card: removingCard ? cardLabel(removingCard) : '' })
        "
        :description="t('account.cards.removeText')"
        @close="onCardDialogClose"
      >
        <p v-if="reoffered === 'remove-card'" class="text-muted" data-account-reauth-note>
          {{ t('account.reauth.note') }}
        </p>
        <template #footer>
          <Button
            type="button"
            variant="ghost"
            :label="t('account.cards.cancel')"
            @click="cardConfirmOpen = false"
          />
          <Button
            type="button"
            variant="danger"
            :loading="cardBusy"
            :label="t('account.cards.removeShort')"
            data-account-card-remove-confirm
            @click="removeCard"
          />
        </template>
      </Dialog>
    </Container>
  </Section>
</template>
