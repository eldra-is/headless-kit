<script setup lang="ts">
/**
 * Account addresses (`/account-addresses`): the active customer's delivery addresses, the default
 * first. Adding and editing happen in a dialog, removing behind a confirmation, and every change is
 * announced. A company's buyer may read its addresses, not change them (`ACCOUNT_ADMIN_REQUIRED`),
 * so for a buyer the controls are left out and a line says who keeps them.
 */
import { computed, nextTick, reactive, ref, watch, type Component } from 'vue';
import {
  AddressFields,
  Badge,
  Button,
  Checkbox,
  Container,
  Dialog,
  EditorPlaceholder,
  EmptyState,
  FieldWrapper,
  FormLayout,
  Input,
  Notice,
  Section,
  VisuallyHidden,
  type FormLayoutSubmitPayload,
} from '@eldrajs/ui';
import { isValidPhone, PhoneInput } from '@eldrajs/ui/phone';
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

const LIMITS = {
  name: 255,
  addressLine1: 255,
  addressLine2: 255,
  city: 128,
  postalCode: 32,
  phone: 64,
};
type TextField = keyof typeof LIMITS;
const TEXT_FIELDS: TextField[] = [
  'name',
  'addressLine1',
  'addressLine2',
  'postalCode',
  'city',
  'phone',
];
const AUTOCOMPLETE: Record<TextField, string> = {
  name: 'name',
  addressLine1: 'address-line1',
  addressLine2: 'address-line2',
  postalCode: 'postal-code',
  city: 'address-level2',
  phone: 'tel-national',
};

/** `AddressFields` names its four fields its own way; the form posts them under the API's names. */
const ADDRESS_NAMES = {
  country: 'countryCode',
  street: 'addressLine1',
  postcode: 'postalCode',
  city: 'city',
} as const;
const addressIds = computed(() => ({
  country: fieldId('country'),
  street: fieldId('addressLine1'),
  postcode: fieldId('postalCode'),
  city: fieldId('city'),
}));
// The labels stay the theme's own texts, so Studio's Theme texts can still change them.
const addressMessages = computed(() => ({
  addressCountry: t('account.addresses.country'),
  addressStreet: t('account.addresses.addressLine1'),
  addressPostcode: t('account.addresses.postalCode'),
  addressCity: t('account.addresses.city'),
}));

const dialogOpen = ref(false);
const editingId = ref<string | null>(null);
const form = reactive<AccountAddressInput & { isDefault: boolean }>({
  name: '',
  addressLine1: '',
  addressLine2: '',
  postalCode: '',
  city: '',
  countryCode: 'IS',
  phone: '',
  isDefault: false,
});
const fieldErrors = reactive<Partial<Record<TextField, string>>>({});
const formError = ref('');
const saving = ref(false);
let returnFocus: HTMLElement | null = null;

function openForm(address: AccountAddress | null, event?: Event): void {
  returnFocus = (event?.currentTarget as HTMLElement | null) ?? null;
  editingId.value = address?.id ?? null;
  form.name = address?.name ?? '';
  form.addressLine1 = address?.addressLine1 ?? '';
  form.addressLine2 = address?.addressLine2 ?? '';
  form.postalCode = address?.postalCode ?? '';
  form.city = address?.city ?? '';
  form.countryCode = address?.countryCode || 'IS';
  form.phone = address?.phone ?? '';
  form.isDefault = address?.isDefault ?? false;
  for (const field of TEXT_FIELDS) fieldErrors[field] = undefined;
  formError.value = '';
  dialogOpen.value = true;
}

const addressErrors = computed(() => ({
  street: fieldErrors.addressLine1,
  postcode: fieldErrors.postalCode,
  city: fieldErrors.city,
}));

function setField(field: TextField, value: string): void {
  form[field] = value;
  fieldErrors[field] = undefined;
}

const ADDRESS_REFUSALS: Record<string, string> = {
  ACCOUNT_ADDRESS_LIMIT: 'account.addresses.limit',
  LOCATION_MANAGED_BY_SOURCE: 'account.addresses.managed',
  ACCOUNT_ADDRESS_INVALID: 'account.addresses.invalid',
  CUSTOMER_COUNTRY_INVALID: 'account.addresses.invalid',
};

async function save(payload: FormLayoutSubmitPayload): Promise<void> {
  payload.event.preventDefault();
  if (saving.value) return;
  fieldErrors.name = form.name.trim() === '' ? t('account.addresses.nameRequired') : undefined;
  for (const field of TEXT_FIELDS) {
    if (form[field].trim().length > LIMITS[field]) {
      fieldErrors[field] = t('account.addresses.tooLong', { max: LIMITS[field] });
    }
  }
  if (form.phone !== '' && !isValidPhone(form.phone)) {
    fieldErrors.phone = t('account.addresses.phoneInvalid');
  }
  const firstInvalid = TEXT_FIELDS.find((field) => fieldErrors[field] !== undefined);
  if (firstInvalid !== undefined) {
    await nextTick();
    document.getElementById(fieldId(firstInvalid))?.focus();
    return;
  }
  saving.value = true;
  formError.value = '';
  const input: AccountAddressInput = {
    name: form.name.trim(),
    addressLine1: form.addressLine1.trim(),
    addressLine2: form.addressLine2.trim(),
    postalCode: form.postalCode.trim(),
    city: form.city.trim(),
    countryCode: form.countryCode,
    phone: form.phone.trim(),
    ...(form.isDefault ? { isDefault: true } : {}),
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
        <FormLayout
          v-if="dialogOpen"
          novalidate
          layout="two"
          :aria-label="
            editingId === null ? t('account.addresses.formAdd') : t('account.addresses.formEdit')
          "
          :submitting="saving"
          @submit="save"
        >
          <template v-if="formError" #errorSummary>
            <p class="font-medium">{{ formError }}</p>
          </template>
          <FieldWrapper
            :id="fieldId('name')"
            :label="t('account.addresses.name')"
            :help="t('account.addresses.nameHelp')"
            required
            full
            :error="fieldErrors.name"
          >
            <Input
              :model-value="form.name"
              name="name"
              :autocomplete="AUTOCOMPLETE.name"
              @update:model-value="setField('name', $event)"
            />
          </FieldWrapper>
          <AddressFields
            :country="form.countryCode"
            :street="form.addressLine1"
            :postcode="form.postalCode"
            :city="form.city"
            :countries="countryOptions"
            :lookup="account.addressLookup"
            :names="ADDRESS_NAMES"
            :ids="addressIds"
            :errors="addressErrors"
            :messages="addressMessages"
            @update:country="form.countryCode = $event || 'IS'"
            @update:street="setField('addressLine1', $event)"
            @update:postcode="setField('postalCode', $event)"
            @update:city="setField('city', $event)"
          >
            <FieldWrapper
              :id="fieldId('addressLine2')"
              :label="t('account.addresses.addressLine2')"
              :error="fieldErrors.addressLine2"
            >
              <Input
                :model-value="form.addressLine2"
                name="addressLine2"
                :autocomplete="AUTOCOMPLETE.addressLine2"
                @update:model-value="setField('addressLine2', $event)"
              />
            </FieldWrapper>
          </AddressFields>
          <FieldWrapper
            :id="fieldId('phone')"
            :label="t('account.addresses.phone')"
            :error="fieldErrors.phone"
          >
            <PhoneInput
              :model-value="form.phone"
              name="phone"
              :default-country="form.countryCode"
              :preferred-countries="[shopCountry]"
              :locale="locale"
              :autocomplete="AUTOCOMPLETE.phone"
              @update:model-value="setField('phone', $event)"
            />
          </FieldWrapper>
          <div class="@two-col:col-span-2">
            <Checkbox v-model="form.isDefault" name="isDefault">
              {{ t('account.addresses.setDefault') }}
            </Checkbox>
          </div>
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
        </FormLayout>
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
