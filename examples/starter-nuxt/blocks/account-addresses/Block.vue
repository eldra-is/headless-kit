<script setup lang="ts">
/**
 * Account addresses (`/account-addresses`): the active customer's delivery addresses, the default
 * first. Adding and editing happen in a dialog, removing behind a confirmation, and every change is
 * announced. A company's buyer may read its addresses, not change them (`ACCOUNT_ADMIN_REQUIRED`),
 * so for a buyer the controls are left out and a line says who keeps them.
 */
import { computed, nextTick, ref, watch, type Component } from 'vue';
import {
  Badge,
  Button,
  Container,
  Dialog,
  EditorPlaceholder,
  EmptyState,
  FieldWrapper,
  Notice,
  Section,
  VisuallyHidden,
} from '@eldrajs/ui';
import { isValidPhone } from '@eldrajs/ui/phone';
import { FieldPhoneInput } from '@eldrajs/ui/phone/vee-validate';
import { FieldCheckbox, FieldInput, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { displayNames } from '@eldrajs/sdk/format/display-names';
import { useI18n } from 'vue-i18n';
import { useAccount } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useRegion } from '../../app/composables/useRegionalFormat';
import { useEditing } from '../../app/composables/useEditing';
import { iconComponent } from '../../app/composables/iconComponent';
import { useUiId } from '../../app/composables/useUiId';
import AccountGate from '../../app/components/AccountGate.vue';
import AccountNav from '../../app/components/AccountNav.vue';
import EldraIcon from '../../app/components/EldraIcon.vue';
import type { AccountAddress, AccountAddressInput } from '../../app/storefront/account';
import AddressFormFields from './parts/AddressFormFields.vue';
import { authorText } from '../../app/utils/authorText';
import { phoneText } from '../../app/utils/phoneText';

const props = defineProps<{ entry: EldraBlockEntry<'account-addresses'> }>();
const { data } = useBlockData(props, 'account-addresses');
const { t, locale } = useI18n();
const shopCountry = useRegion()?.countryCode || 'IS';
const editing = useEditing();
const { account, phase, session, returnTo, retry } = useAccount();
const uid = useUiId();
const headingId = `account-addresses-heading-${uid}`;
const fieldId = (name: string): string => `account-addresses-${uid}-${name}`;
const MapPinIcon: Component = iconComponent('map-pin');

const heading = computed(() => authorText(data.value.heading));
const signInHref = computed(() => account.signInHref(returnTo.value));
/** A company's buyer reads its addresses; only an admin changes them. */
const readOnly = computed(() => {
  const active = session.value?.activeCustomer;
  return (
    active !== null && active !== undefined && active.type !== 'PERSON' && active.role !== 'ADMIN'
  );
});

const addresses = ref<AccountAddress[] | null>(null);
const loadFailed = ref(false);
const announcement = ref('');
const listError = ref('');

async function load(): Promise<void> {
  loadFailed.value = false;
  const result = await account.addresses();
  if (result.ok) addresses.value = result.data;
  else if (result.reason !== 'signed-out') loadFailed.value = true;
}
watch(
  phase,
  (value) => {
    if (value === 'signed-in' && addresses.value === null) void load();
  },
  { immediate: true }
);

/** The countries a form offers, named in the page's language. */
const COUNTRIES = [
  'IS',
  'DK',
  'FO',
  'GL',
  'NO',
  'SE',
  'FI',
  'GB',
  'IE',
  'DE',
  'NL',
  'FR',
  'ES',
  'IT',
  'PL',
  'US',
  'CA',
];
const countryOptions = computed(() => {
  let names: Intl.DisplayNames | null = null;
  try {
    // The SDK's names, because Chrome has no Icelandic ones and would answer "Iceland".
    names = displayNames(locale.value, { type: 'region' });
  } catch {
    names = null;
  }
  return COUNTRIES.map((code) => ({ value: code, label: names?.of(code) ?? code }));
});
const countryName = (code: string): string =>
  countryOptions.value.find((option) => option.value === code)?.label ?? code;

function linesOf(address: AccountAddress): string[] {
  return [
    address.addressLine1,
    address.addressLine2,
    [address.postalCode, address.city].filter(Boolean).join(' '),
    countryName(address.countryCode),
    phoneText(address.phone, shopCountry),
  ].filter((line) => line !== '');
}

// --- add and edit -----------------------------------------------------------------------------

/** The platform's length limits, in characters: each a `max` rule on its field. */
const LIMITS = {
  name: 255,
  addressLine1: 255,
  addressLine2: 255,
  city: 128,
  postalCode: 32,
};
type TextField = keyof typeof LIMITS;

const ADDRESS_FIELDS = ['countryCode', 'addressLine1', 'postalCode', 'city'] as const;
const addressIds = computed(() => ({
  countryCode: fieldId('country'),
  addressLine1: fieldId('addressLine1'),
  postalCode: fieldId('postalCode'),
  city: fieldId('city'),
}));
// The labels stay the theme's own texts, so Studio's Theme texts can still change them.
const addressLabels = computed(() => ({
  country: t('account.addresses.country'),
  street: t('account.addresses.addressLine1'),
  postcode: t('account.addresses.postalCode'),
  city: t('account.addresses.city'),
}));

const rulesFor = (field: TextField): string =>
  field === 'name' ? `required|max:${LIMITS.name}` : `max:${LIMITS[field]}`;
const messagesFor = (field: TextField): Record<string, string> => ({
  required: t('account.addresses.nameRequired'),
  max: t('account.addresses.tooLong', { max: LIMITS[field] }),
});
const addressRules = computed(() =>
  Object.fromEntries(
    ADDRESS_FIELDS.filter((field) => field !== 'countryCode').map((field) => [
      field,
      rulesFor(field as TextField),
    ])
  )
);
const addressRuleMessages = computed(() =>
  Object.fromEntries(
    ADDRESS_FIELDS.filter((field) => field !== 'countryCode').map((field) => [
      field,
      messagesFor(field as TextField),
    ])
  )
);
/** A number the shop can call, when one is given, in any country. */
function phoneRule(value: unknown): true | string {
  const phone = typeof value === 'string' ? value : '';
  return phone === '' || isValidPhone(phone) || t('account.addresses.phoneInvalid');
}

const dialogOpen = ref(false);
const editingId = ref<string | null>(null);
/** What the form starts on: the address being edited, or an empty one in Iceland. */
const formStart = ref<FormValues>({});
const formError = ref('');
const saving = ref(false);
const formRef = ref<{ form: { setFieldValue(path: string, value: unknown): void } } | null>(null);
let returnFocus: HTMLElement | null = null;

function openForm(address: AccountAddress | null, event?: Event): void {
  returnFocus = (event?.currentTarget as HTMLElement | null) ?? null;
  editingId.value = address?.id ?? null;
  formStart.value = {
    name: address?.name ?? '',
    addressLine1: address?.addressLine1 ?? '',
    addressLine2: address?.addressLine2 ?? '',
    postalCode: address?.postalCode ?? '',
    city: address?.city ?? '',
    countryCode: address?.countryCode || 'IS',
    phone: address?.phone ?? '',
    isDefault: address?.isDefault ?? false,
  };
  formError.value = '';
  dialogOpen.value = true;
}

function setFormValue(path: string, value: string): void {
  formRef.value?.form.setFieldValue(path, value);
}

const ADDRESS_REFUSALS: Record<string, string> = {
  ACCOUNT_ADDRESS_LIMIT: 'account.addresses.limit',
  LOCATION_MANAGED_BY_SOURCE: 'account.addresses.managed',
  ACCOUNT_ADDRESS_INVALID: 'account.addresses.invalid',
  CUSTOMER_COUNTRY_INVALID: 'account.addresses.invalid',
};

async function save(values: FormValues): Promise<void> {
  if (saving.value) return;
  const text = (key: string): string => String(values[key] ?? '').trim();
  saving.value = true;
  formError.value = '';
  const input: AccountAddressInput = {
    name: text('name'),
    addressLine1: text('addressLine1'),
    addressLine2: text('addressLine2'),
    postalCode: text('postalCode'),
    city: text('city'),
    countryCode: text('countryCode') || 'IS',
    phone: text('phone'),
    ...(values.isDefault === true ? { isDefault: true } : {}),
  };
  const result = await account.saveAddress(editingId.value, input);
  saving.value = false;
  if (!result.ok) {
    const key = result.errorId ? ADDRESS_REFUSALS[result.errorId] : undefined;
    formError.value = t(key ?? 'account.addresses.failed');
    return;
  }
  dialogOpen.value = false;
  announcement.value = t('account.addresses.saved');
  await load();
}

function onDialogClose(): void {
  const target = returnFocus;
  returnFocus = null;
  void nextTick(() => target?.focus());
}

// --- default and remove -----------------------------------------------------------------------

async function makeDefault(address: AccountAddress): Promise<void> {
  listError.value = '';
  const { id, isDefault: _isDefault, ...rest } = address;
  const result = await account.saveAddress(id, { ...rest, isDefault: true });
  if (!result.ok) {
    const key = result.errorId ? ADDRESS_REFUSALS[result.errorId] : undefined;
    listError.value = t(key ?? 'account.addresses.failed');
    return;
  }
  announcement.value = t('account.addresses.saved');
  await load();
}

const removing = ref<AccountAddress | null>(null);
const confirmOpen = ref(false);
const removeBusy = ref(false);
const listEl = ref<HTMLElement | null>(null);

function askRemove(address: AccountAddress, event: Event): void {
  returnFocus = event.currentTarget as HTMLElement | null;
  removing.value = address;
  confirmOpen.value = true;
}

async function remove(): Promise<void> {
  const address = removing.value;
  if (address === null || removeBusy.value) return;
  removeBusy.value = true;
  const result = await account.deleteAddress(address.id);
  removeBusy.value = false;
  if (!result.ok) {
    confirmOpen.value = false;
    const key = result.errorId ? ADDRESS_REFUSALS[result.errorId] : undefined;
    listError.value = t(key ?? 'account.addresses.removeFailed');
    return;
  }
  returnFocus = null;
  confirmOpen.value = false;
  announcement.value = t('account.addresses.removed', { name: address.name });
  await load();
  await nextTick();
  listEl.value?.querySelector<HTMLElement>('button')?.focus();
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
          {{ heading || t('account.addresses.title') }}
        </h1>
      </div>

      <EditorPlaceholder
        v-if="editing"
        class="mb-6"
        :label="t('account.editorHintLabel')"
        :help="t('account.editorHintHelp')"
      />

      <AccountGate :phase="phase" :sign-in-href="signInHref" @retry="retry">
        <AccountNav current="addresses" />
        <VisuallyHidden as="p" role="status">{{ announcement }}</VisuallyHidden>

        <p v-if="addresses === null && !loadFailed" role="status" class="text-muted">
          {{ t('account.loading') }}
        </p>
        <EmptyState
          v-else-if="addresses === null"
          variant="error"
          :heading-level="2"
          :title="t('account.addresses.loadFailed')"
        >
          <template #actions>
            <Button type="button" variant="primary" :label="t('account.retry')" @click="load" />
          </template>
        </EmptyState>

        <template v-else>
          <Notice
            v-if="readOnly"
            tone="info"
            class="mb-6"
            :text="t('account.addresses.readOnly')"
          />
          <div v-if="!readOnly" class="mb-6">
            <Button
              type="button"
              variant="primary"
              :label="t('account.addresses.add')"
              data-account-address-add
              @click="openForm(null, $event)"
            >
              <template #leadingIcon>
                <EldraIcon name="plus" size="sm" />
              </template>
            </Button>
          </div>
          <p v-if="listError" role="alert" class="text-danger mb-4">{{ listError }}</p>

          <EmptyState
            v-if="addresses.length === 0"
            :icon="MapPinIcon"
            :heading-level="2"
            :title="t('account.addresses.emptyTitle')"
            :text="t('account.addresses.emptyText')"
          />
          <ul
            v-else
            ref="listEl"
            role="list"
            :aria-label="t('account.addresses.listLabel')"
            class="@tablet:grid-cols-2 m-0 grid list-none gap-4 p-0"
          >
            <li
              v-for="address in addresses"
              :key="address.id"
              class="border-border bg-surface grid content-between gap-4 rounded-lg border p-5"
            >
              <div class="grid gap-1">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-text text-base font-semibold">{{ address.name }}</h2>
                  <Badge
                    v-if="address.isDefault"
                    tone="primary"
                    :label="t('account.addresses.default')"
                  />
                </div>
                <address class="text-muted not-italic">
                  <span v-for="line in linesOf(address)" :key="line" class="block">{{ line }}</span>
                </address>
              </div>
              <div v-if="!readOnly" class="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :aria-label="t('account.addresses.edit', { name: address.name })"
                  :label="t('account.addresses.editShort')"
                  @click="openForm(address, $event)"
                />
                <Button
                  v-if="!address.isDefault"
                  type="button"
                  variant="ghost"
                  size="sm"
                  :aria-label="t('account.addresses.makeDefault', { name: address.name })"
                  :label="t('account.addresses.makeDefaultShort')"
                  @click="makeDefault(address)"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  :aria-label="t('account.addresses.remove', { name: address.name })"
                  :label="t('account.addresses.removeConfirm')"
                  @click="askRemove(address, $event)"
                />
              </div>
            </li>
          </ul>
        </template>
      </AccountGate>

      <Dialog
        v-model="dialogOpen"
        :title="
          editingId === null ? t('account.addresses.formAdd') : t('account.addresses.formEdit')
        "
        @close="onDialogClose"
      >
        <Form
          v-if="dialogOpen"
          ref="formRef"
          layout="two"
          :aria-label="
            editingId === null ? t('account.addresses.formAdd') : t('account.addresses.formEdit')
          "
          :submitting="saving"
          :initial-values="formStart"
          :summary="false"
          :form-errors="formError ? [formError] : []"
          @submit="save"
        >
          <template #errorSummary>
            <p class="font-medium">{{ formError }}</p>
          </template>
          <template #default="{ errors, values }">
            <FieldWrapper
              :id="fieldId('name')"
              :label="t('account.addresses.name')"
              :help="t('account.addresses.nameHelp')"
              full
              :error="errors.name"
            >
              <FieldInput
                name="name"
                autocomplete="name"
                :rules="rulesFor('name')"
                :rule-messages="messagesFor('name')"
              />
            </FieldWrapper>
            <AddressFormFields
              :values="values"
              :set-value="setFormValue"
              :countries="countryOptions"
              :lookup="account.addressLookup"
              :ids="addressIds"
              :labels="addressLabels"
              :errors="errors"
              :rules="addressRules"
              :rule-messages="addressRuleMessages"
            >
              <FieldWrapper
                :id="fieldId('addressLine2')"
                :label="t('account.addresses.addressLine2')"
                :error="errors.addressLine2"
              >
                <FieldInput
                  name="addressLine2"
                  autocomplete="address-line2"
                  :rules="rulesFor('addressLine2')"
                  :rule-messages="messagesFor('addressLine2')"
                />
              </FieldWrapper>
            </AddressFormFields>
            <FieldWrapper
              :id="fieldId('phone')"
              :label="t('account.addresses.phone')"
              :error="errors.phone"
            >
              <FieldPhoneInput
                name="phone"
                :rules="phoneRule"
                :default-country="String(values.countryCode || 'IS')"
                :preferred-countries="[shopCountry]"
                :locale="locale"
                autocomplete="tel-national"
              />
            </FieldWrapper>
            <div class="@two-col:col-span-2">
              <FieldCheckbox name="isDefault">
                {{ t('account.addresses.setDefault') }}
              </FieldCheckbox>
            </div>
          </template>
          <template #actions>
            <Button
              type="button"
              variant="ghost"
              :label="t('account.addresses.cancel')"
              @click="dialogOpen = false"
            />
            <Button
              type="submit"
              variant="primary"
              :loading="saving"
              :label="t('account.addresses.save')"
            />
          </template>
        </Form>
      </Dialog>

      <Dialog
        v-model="confirmOpen"
        size="sm"
        :title="t('account.addresses.removeTitle', { name: removing?.name ?? '' })"
        :description="t('account.addresses.removeText')"
        @close="onDialogClose"
      >
        <template #footer>
          <Button
            type="button"
            variant="ghost"
            :label="t('account.addresses.cancel')"
            @click="confirmOpen = false"
          />
          <Button
            type="button"
            variant="danger"
            :loading="removeBusy"
            :label="t('account.addresses.removeConfirm')"
            data-account-address-remove-confirm
            @click="remove"
          />
        </template>
      </Dialog>
    </Container>
  </Section>
</template>
