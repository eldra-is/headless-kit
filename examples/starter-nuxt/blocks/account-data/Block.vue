<script setup lang="ts">
/**
 * Saved details (`/account-data`): the active customer's entries of the shop's data types kept on
 * accounts, a section per type (docs/my-account.md, Saved data). A type kept once (`ONE`) is one
 * card; a type kept many times (`MANY`) is a card per entry, named by its label. Adding and editing
 * happen in a dialog (`DataTypeForm`), removing behind a confirmation, and every change is
 * announced. The author may list the types to show; empty shows every type.
 *
 * Private values show only after a sign-in from the last 15 minutes: until then they read Hidden,
 * and a note offers to sign in again (`./accountReauth.ts` keeps the reason in this tab meanwhile).
 * A company's buyer reads the company's entries, not changes them (`ACCOUNT_ADMIN_REQUIRED`). A shop
 * without saved data (`FEATURE_DISABLED`) or with no type on accounts gets one calm line, because
 * this page is seeded on every site.
 */
import { computed, nextTick, ref, watch, type Component } from 'vue';
import {
  Button,
  Container,
  Dialog,
  EditorPlaceholder,
  EmptyState,
  Notice,
  Section,
  VisuallyHidden,
} from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAccount } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { iconComponent } from '../../app/composables/iconComponent';
import { useUiId } from '../../app/composables/useUiId';
import AccountGate from '../../app/components/AccountGate.vue';
import AccountNav from '../../app/components/AccountNav.vue';
import EldraIcon from '../../app/components/EldraIcon.vue';
import {
  ACCOUNT_REAUTH_WINDOW_MS,
  rememberReauth,
  takeReauth,
} from '../../app/storefront/accountReauth';
import {
  DATA_ENTRY_LIMIT,
  type ConsentNotice,
  type DataEntry,
  type DataEntryInput,
  type DataType,
} from '../../app/storefront/dataTypes';
import { authorText } from '../../app/utils/authorText';
import DataEntryValues from './parts/DataEntryValues.vue';
import DataTypeForm from './parts/DataTypeForm.vue';

const props = defineProps<{ entry: EldraBlockEntry<'account-data'> }>();
const { data } = useBlockData(props, 'account-data');
const { t } = useI18n();
const editing = useEditing();
const { account, phase, session, returnTo, retry } = useAccount();
const uid = useUiId();
const headingId = `account-data-heading-${uid}`;
const typeHeadingId = (key: string): string => `account-data-${uid}-${key}`;
const BadgeIcon: Component = iconComponent('id-badge-2');

const heading = computed(() => authorText(data.value.heading));
const signInHref = computed(() => account.signInHref(returnTo.value));

/** A company's buyer reads its entries; only an admin changes them. */
const refusedAsBuyer = ref(false);
const readOnly = computed(() => {
  if (refusedAsBuyer.value) return true;
  const active = session.value?.activeCustomer;
  return (
    active !== null && active !== undefined && active.type !== 'PERSON' && active.role !== 'ADMIN'
  );
});

// --- reading --------------------------------------------------------------------------------

const types = ref<DataType[] | null>(null);
const entries = ref<DataEntry[]>([]);
const revealed = ref(false);
const nothing = ref(false);
const loadFailed = ref(false);
const consent = ref<ConsentNotice | null>(null);
const announcement = ref('');
const listError = ref('');
/** Limits the platform answered with a refusal, by type, over the usual ones. */
const learnedLimits = ref<Record<string, number>>({});

/** The types this block shows: the author's, in their order, else every one kept on accounts. */
const shownTypes = computed<DataType[]>(() => {
  const all = types.value ?? [];
  const chosen = (data.value.types ?? [])
    .map((key) => (typeof key === 'string' ? key.trim() : ''))
    .filter((key) => key !== '');
  if (chosen.length === 0) return all;
  return chosen.flatMap((key) => all.find((type) => type.key === key) ?? []);
});
const entriesOf = (type: DataType): DataEntry[] =>
  entries.value.filter((entry) => entry.typeKey === type.key);
const limitOf = (type: DataType): number =>
  learnedLimits.value[type.key] ?? DATA_ENTRY_LIMIT[type.entries];
/**
 * A new entry of this type cannot be saved until private values show: one of its required fields
 * is private, and a private field cannot be filled on an old sign-in.
 */
const addNeedsReveal = (type: DataType): boolean =>
  !revealed.value && type.fields.some((field) => field.required && field.sensitive);
const canAdd = (type: DataType): boolean =>
  !readOnly.value && entriesOf(type).length < limitOf(type) && !addNeedsReveal(type);
/** Add is held back only by an old sign-in: say so where the button would be. */
const addWaitsForReveal = (type: DataType): boolean =>
  !readOnly.value && entriesOf(type).length < limitOf(type) && addNeedsReveal(type);
const entryName = (type: DataType, entry: DataEntry): string => entry.label || type.name;

const hasPrivate = computed(() =>
  shownTypes.value.some((type) => type.fields.some((field) => field.sensitive))
);
const needsReveal = computed(() => !revealed.value && hasPrivate.value);

let askedSessionAgain = false;

async function load(): Promise<void> {
  loadFailed.value = false;
  const [typesRead, entriesRead] = await Promise.all([account.dataTypes(), account.dataEntries()]);
  const failure = !typesRead.ok ? typesRead : !entriesRead.ok ? entriesRead : null;
  if (failure !== null || !typesRead.ok || !entriesRead.ok) {
    // Signed out since the page opened: the line is never left loading. The gate reads the
    // session again, once, so a sign-in that has ended shows the sign-in; if the session still
    // says signed in, the failed read stands, with its Try again.
    if (failure?.reason === 'signed-out') {
      loadFailed.value = true;
      if (!askedSessionAgain) {
        askedSessionAgain = true;
        void retry();
      }
      return;
    }
    // A shop without saved data: the seeded page says so calmly.
    if (failure?.reason === 'unavailable' && failure.errorId === 'FEATURE_DISABLED') {
      nothing.value = true;
      types.value = [];
      return;
    }
    loadFailed.value = true;
    return;
  }
  nothing.value = false;
  listError.value = '';
  types.value = typesRead.data;
  entries.value = entriesRead.data.items;
  revealed.value = entriesRead.data.revealed;
  if (consent.value === null && revealed.value && hasPrivate.value && !readOnly.value) {
    const notice = await account.dataConsentNotice();
    consent.value = notice.ok ? notice.data : null;
  }
}

// --- a fresh sign-in --------------------------------------------------------------------------

/** True when this page came back from a sign-in asked for its private details. */
const resumed = ref(false);
let reauthedAt: number | null = null;
let resumeRead = false;

/**
 * Sends the person to sign in again to see or set private details. False, and nothing sent, when
 * they came back from one moments ago: signing in once more will not change the answer.
 */
function signInAgain(): boolean {
  if (reauthedAt !== null && Date.now() - reauthedAt < ACCOUNT_REAUTH_WINDOW_MS) return false;
  rememberReauth(window.location.pathname, { action: 'edit-private-data' });
  window.location.assign(account.reauthHref(returnTo.value, session.value?.user?.email));
  return true;
}

function revealPrivate(): void {
  listError.value = '';
  if (!signInAgain()) listError.value = t('account.reauth.failed');
}

watch(
  phase,
  (value) => {
    if (value !== 'signed-in') return;
    if (!resumeRead) {
      resumeRead = true;
      const pending = takeReauth(window.location.pathname);
      if (pending?.action === 'edit-private-data') {
        reauthedAt = Date.now();
        resumed.value = true;
      }
    }
    if (types.value === null) void load();
  },
  { immediate: true }
);

// --- add and edit -----------------------------------------------------------------------------

const dialogOpen = ref(false);
const formType = ref<DataType | null>(null);
const formEntry = ref<DataEntry | null>(null);
/** Counts the forms opened, so each opening starts a fresh form. */
const formRun = ref(0);
const formErrors = ref<Record<string, string> | undefined>(undefined);
const formError = ref('');
const saving = ref(false);
let returnFocus: HTMLElement | null = null;

const formTitle = computed(() => {
  const type = formType.value;
  if (type === null) return '';
  return formEntry.value === null
    ? t('account.data.formAdd', { name: type.name })
    : t('account.data.formEdit', { name: entryName(type, formEntry.value) });
});
// The form reads its starting values once, so a new entry, a refreshed one or a sign-in that now
// shows private values starts a new form.
const formKey = computed(
  () =>
    `${formRun.value}:${formEntry.value?.id ?? 'new'}:${formEntry.value?.updatedAt ?? ''}:${revealed.value}`
);

function openForm(type: DataType, entry: DataEntry | null, event: Event): void {
  returnFocus = (event.currentTarget as HTMLElement | null) ?? null;
  formType.value = type;
  formEntry.value = entry;
  formErrors.value = undefined;
  formError.value = '';
  formRun.value += 1;
  dialogOpen.value = true;
}

/** A type's heading, for when the control that had focus is gone. */
function focusSection(typeKey: string): void {
  document
    .querySelector<HTMLElement>(`[data-account-data-type="${CSS.escape(typeKey)}"] h2`)
    ?.focus();
}

function focusEdit(entryId: string): void {
  document.querySelector<HTMLElement>(`[data-account-data-edit="${CSS.escape(entryId)}"]`)?.focus();
}

const CHANGED = new Set([
  'DATA_ENTRY_CHANGED',
  'DATA_TYPE_CHANGED',
  'DATA_TYPE_ARCHIVED',
  'DATA_TYPE_NOT_USED_ON',
]);

async function save(input: DataEntryInput): Promise<void> {
  const type = formType.value;
  if (type === null || saving.value) return;
  saving.value = true;
  formError.value = '';
  formErrors.value = undefined;
  listError.value = '';
  const result = await account.saveDataEntry(formEntry.value?.id ?? null, type.key, input);
  saving.value = false;
  if (result.ok) {
    returnFocus = null;
    dialogOpen.value = false;
    announcement.value = t('account.data.saved');
    await load();
    await nextTick();
    focusEdit(result.data.id);
    return;
  }
  switch (result.reason) {
    case 'invalid':
      if (result.fields && Object.keys(result.fields).length > 0) formErrors.value = result.fields;
      else formError.value = t('account.data.failed');
      return;
    case 'reauth':
      if (signInAgain()) return;
      formError.value = t('account.reauth.failed');
      return;
    case 'forbidden':
      // The Edit or Add that opened the form is gone now the page is read-only.
      returnFocus = null;
      refusedAsBuyer.value = true;
      dialogOpen.value = false;
      await nextTick();
      focusSection(type.key);
      return;
    case 'conflict':
      if (result.errorId === 'DATA_ENTRY_LIMIT_REACHED') {
        if (result.limit !== undefined) {
          learnedLimits.value = { ...learnedLimits.value, [type.key]: result.limit };
        }
        formError.value = t('account.data.limit');
        return;
      }
      if (result.errorId === 'DATA_ENTRY_CONSENT_CHANGED') {
        const notice = await account.dataConsentNotice();
        consent.value = notice.ok ? notice.data : null;
        formError.value = t('account.data.consentChanged');
        return;
      }
      if (result.errorId !== undefined && CHANGED.has(result.errorId)) {
        dialogOpen.value = false;
        listError.value = t('account.data.changed');
        await load();
        return;
      }
      formError.value = t('account.data.failed');
      return;
    case 'not-found':
      dialogOpen.value = false;
      listError.value = t('account.data.changed');
      await load();
      return;
    default:
      formError.value = t('account.data.failed');
  }
}

function onDialogClose(): void {
  const target = returnFocus;
  returnFocus = null;
  void nextTick(() => target?.focus());
}

// --- remove -----------------------------------------------------------------------------------

const removing = ref<{ type: DataType; entry: DataEntry } | null>(null);
const confirmOpen = ref(false);
const removeBusy = ref(false);
const removeName = computed(() =>
  removing.value ? entryName(removing.value.type, removing.value.entry) : ''
);

function askRemove(type: DataType, entry: DataEntry, event: Event): void {
  returnFocus = event.currentTarget as HTMLElement | null;
  removing.value = { type, entry };
  confirmOpen.value = true;
}

async function remove(): Promise<void> {
  const target = removing.value;
  if (target === null || removeBusy.value) return;
  removeBusy.value = true;
  listError.value = '';
  const result = await account.removeDataEntry(target.entry.id);
  removeBusy.value = false;
  if (!result.ok) {
    if (result.reason === 'forbidden' || result.reason === 'not-found') {
      // The Remove that opened the confirmation is gone: the page is read-only, or the entry is.
      returnFocus = null;
      confirmOpen.value = false;
      if (result.reason === 'forbidden') refusedAsBuyer.value = true;
      else await load();
      await nextTick();
      focusSection(target.type.key);
      return;
    }
    confirmOpen.value = false;
    listError.value = t('account.data.removeFailed');
    return;
  }
  returnFocus = null;
  confirmOpen.value = false;
  announcement.value = t('account.data.removed', { name: removeName.value });
  await load();
  await nextTick();
  const sectionEl = document.querySelector<HTMLElement>(
    `[data-account-data-type="${CSS.escape(target.type.key)}"]`
  );
  (sectionEl?.querySelector<HTMLElement>('button') ?? sectionEl?.querySelector('h2'))?.focus();
}
</script>

<template>
  <Section spacing="md" :labelled-by="headingId">
    <Container width="content">
      <div class="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h1
          :id="headingId"
          class="font-heading text-text @tablet:text-h2 text-[1.625rem] leading-[1.15] font-bold"
        >
          {{ heading || t('account.data.title') }}
        </h1>
      </div>

      <EditorPlaceholder
        v-if="editing"
        class="mb-6"
        :label="t('account.editorHintLabel')"
        :help="t('account.editorHintHelp')"
      />

      <AccountGate :phase="phase" :sign-in-href="signInHref" @retry="retry">
        <AccountNav current="data" />
        <VisuallyHidden as="p" role="status">{{ announcement }}</VisuallyHidden>

        <p
          v-if="types === null && !loadFailed"
          role="status"
          class="text-muted"
          data-account-data-loading
        >
          {{ t('account.loading') }}
        </p>
        <EmptyState
          v-else-if="loadFailed"
          variant="error"
          :heading-level="2"
          :title="t('account.data.loadFailed')"
        >
          <template #actions>
            <Button
              type="button"
              variant="primary"
              :label="t('account.retry')"
              data-account-data-retry
              @click="load"
            />
          </template>
        </EmptyState>
        <EmptyState
          v-else-if="nothing || shownTypes.length === 0"
          :icon="BadgeIcon"
          :heading-level="2"
          :title="t('account.data.nothing')"
          data-account-data-nothing
        />

        <template v-else>
          <Notice
            v-if="readOnly"
            tone="info"
            class="mb-6"
            :text="t('account.data.adminOnly')"
            data-account-data-read-only
          />
          <p v-if="resumed" class="text-muted mb-6" data-account-reauth-note>
            {{ t('account.reauth.note') }}
          </p>
          <div
            v-if="needsReveal"
            class="border-border bg-surface mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
            data-account-data-reveal
          >
            <p class="text-text m-0 flex items-center gap-2">
              <EldraIcon name="lock" size="sm" />
              {{ t('account.data.signInAgain') }}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              :label="t('account.data.signInAgainButton')"
              @click="revealPrivate"
            />
          </div>
          <p v-if="listError" role="alert" class="text-danger mb-4">{{ listError }}</p>

          <div class="grid gap-10">
            <section
              v-for="type in shownTypes"
              :key="type.key"
              :aria-labelledby="typeHeadingId(type.key)"
              class="grid gap-4"
              :data-account-data-type="type.key"
            >
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="grid gap-1">
                  <h2
                    :id="typeHeadingId(type.key)"
                    tabindex="-1"
                    class="text-text text-lg font-semibold focus:outline-none"
                  >
                    {{ type.name }}
                  </h2>
                  <p v-if="type.help" class="text-muted m-0">{{ type.help }}</p>
                </div>
                <p
                  v-if="addWaitsForReveal(type)"
                  class="text-muted m-0 flex items-center gap-2 text-sm"
                  data-account-data-add-needs-reveal
                >
                  <EldraIcon name="lock" size="sm" />
                  {{ t('account.data.addNeedsSignIn') }}
                </p>
                <Button
                  v-if="canAdd(type)"
                  type="button"
                  variant="outline"
                  size="sm"
                  :label="t('account.data.add')"
                  :aria-label="t('account.data.addTo', { name: type.name })"
                  data-account-data-add
                  @click="openForm(type, null, $event)"
                >
                  <template #leadingIcon>
                    <EldraIcon name="plus" size="sm" />
                  </template>
                </Button>
              </div>

              <p v-if="entriesOf(type).length === 0" class="text-muted m-0">
                {{ t('account.data.empty') }}
              </p>
              <ul
                v-else
                role="list"
                :aria-labelledby="typeHeadingId(type.key)"
                :class="[
                  'm-0 grid list-none gap-4 p-0',
                  type.entries === 'MANY' ? '@tablet:grid-cols-2' : '',
                ]"
              >
                <li
                  v-for="entry in entriesOf(type)"
                  :key="entry.id"
                  class="border-border bg-surface grid content-between gap-4 rounded-lg border p-5"
                  :data-account-data-entry="entry.id"
                >
                  <div class="grid gap-3">
                    <h3 v-if="type.entries === 'MANY'" class="text-text text-base font-semibold">
                      {{ entryName(type, entry) }}
                    </h3>
                    <DataEntryValues :type="type" :entry="entry" />
                  </div>
                  <div v-if="!readOnly" class="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      :aria-label="t('account.data.edit', { name: entryName(type, entry) })"
                      :label="t('account.data.editShort')"
                      :data-account-data-edit="entry.id"
                      @click="openForm(type, entry, $event)"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      :aria-label="t('account.data.remove', { name: entryName(type, entry) })"
                      :label="t('account.data.removeShort')"
                      @click="askRemove(type, entry, $event)"
                    />
                  </div>
                </li>
              </ul>
            </section>
          </div>
        </template>
      </AccountGate>

      <Dialog v-model="dialogOpen" :title="formTitle" @close="onDialogClose">
        <div v-if="dialogOpen && formType" class="grid gap-4">
          <p v-if="formError" role="alert" class="text-danger m-0 font-medium">{{ formError }}</p>
          <DataTypeForm
            :key="formKey"
            :type="formType"
            :entry="formEntry"
            :revealed="revealed"
            :consent="consent"
            :server-errors="formErrors"
            :busy="saving"
            @submit="save"
            @cancel="dialogOpen = false"
          />
        </div>
      </Dialog>

      <Dialog
        v-model="confirmOpen"
        size="sm"
        :title="t('account.data.removeTitle', { name: removeName })"
        :description="t('account.data.removeText')"
        @close="onDialogClose"
      >
        <template #footer>
          <Button
            type="button"
            variant="ghost"
            :label="t('account.data.cancel')"
            @click="confirmOpen = false"
          />
          <Button
            type="button"
            variant="danger"
            :loading="removeBusy"
            :label="t('account.data.removeConfirm')"
            data-account-data-remove-confirm
            @click="remove"
          />
        </template>
      </Dialog>
    </Container>
  </Section>
</template>
