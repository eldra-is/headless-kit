import { nextTick, shallowRef } from 'vue';
import {
  ACCOUNT_ORDERS_PAGE_SIZE,
  SIGNED_OUT,
  type AccountAddress,
  type AccountCard,
  type AccountFavourite,
  type AccountOrderDetail,
  type AccountOrderSummary,
  type AccountProfile,
  type AccountResult,
  type AccountSession,
  type StorefrontAccount,
} from './account';
import type { EldraAddressLookup, EldraAddressSuggestion } from '@eldrajs/sdk';
import {
  checkDataValue,
  checkDataValues,
  DATA_ENTRY_LIMIT,
  DEMO_CONSENT_NOTICE,
  DEMO_DATA_TYPES,
  demoDataEntries,
  type StoredDataEntry,
} from './accountDemoData';
import type { DataEntry, DataEntryInput, DataEntryValue, DataType } from './dataTypes';
import type { StorefrontCartLine } from './types';

/**
 * Who the demo storefront has signed in: a consumer, a company's buyer (with sales orders), nobody,
 * a site that cannot sign anyone in (a preview, the page builder), or a deployed shop whose session
 * route answers 404 because it has no customer accounts (`no-accounts`).
 */
export type DemoAccountMode =
  | 'consumer'
  | 'business'
  | 'signed-out'
  | 'unavailable'
  | 'no-accounts';

export interface DemoAccountOptions {
  mode?: DemoAccountMode;
  /** The account's favourites, newest first (product ids); none by default. */
  favourites?: string[];
  /** The demo's own order lines, reused for the past orders. */
  lines: StorefrontCartLine[];
  /** What the demo shop sells in, and so what the past orders were paid in; `USD` by default. */
  currency?: string;
  /**
   * The shop's data types kept on accounts, `DEMO_DATA_TYPES` by default; `'disabled'` for a shop
   * without saved data (`FEATURE_DISABLED`).
   */
  dataTypes?: DataType[] | 'disabled';
  /** Whether the sign-in is recent enough to show and set private values; true by default. */
  dataRevealed?: boolean;
}

const CONSUMER = { id: 'cust-avery', name: 'Avery Lindqvist', type: 'PERSON', role: 'ADMIN' };
const COMPANY = {
  id: 'cust-harbor',
  name: 'Harbor & Pine Interiors',
  type: 'COMPANY',
  role: 'BUYER',
  number: '10442',
};

function sessionFor(mode: DemoAccountMode): AccountSession | null {
  if (mode === 'unavailable' || mode === 'no-accounts') return null;
  if (mode === 'signed-out') return SIGNED_OUT;
  const customer = mode === 'business' ? COMPANY : CONSUMER;
  return {
    signedIn: true,
    user: { email: 'avery@example.com', firstName: 'Avery', lastName: 'Lindqvist' },
    activeCustomer: customer,
    customers: [customer],
  };
}

function orderFrom(
  lines: StorefrontCartLine[],
  summary: AccountOrderSummary,
  shipping: number | null
): AccountOrderDetail {
  const mapped = lines.map((line) => ({
    id: line.id,
    title: line.title,
    variantLabel: line.variantLabel,
    sku: line.variantId,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    lineTotal: line.lineTotal,
    image: line.image ?? null,
  }));
  const subtotal = mapped.reduce((sum, line) => sum + line.lineTotal, 0);
  return {
    id: summary.id,
    kind: summary.kind,
    number: summary.number,
    channel: summary.channel,
    placedAt: summary.placedAt,
    currency: summary.currency,
    status: summary.status,
    lines: mapped,
    totals: {
      subtotal,
      discount: 0,
      shipping,
      tax: Math.round(subtotal * 0.0775 * 100) / 100,
      giftCard: 0,
      total: subtotal + (shipping ?? 0),
    },
    address:
      summary.channel === 'POS'
        ? []
        : ['Avery Lindqvist', '418 Alder Street', 'Portland OR 97205', 'US'],
    delivery:
      summary.channel === 'POS' ? null : { kind: 'HOME', carrier: 'UPS', place: 'Front door' },
    ...(summary.kind === 'SALES_ORDER' ? { reference: 'PO-2291' } : {}),
  };
}

/** Which of the demo's lines each past order holds, so its total adds up. */
function linesOf(lines: StorefrontCartLine[], orderId: string): StorefrontCartLine[] {
  const pick = (indexes: number[], times = 1): StorefrontCartLine[] =>
    indexes.flatMap((index) => {
      const line = lines[index];
      return line === undefined
        ? []
        : [{ ...line, quantity: line.quantity * times, lineTotal: line.lineTotal * times }];
    });
  switch (orderId) {
    case 'order-10391':
      return pick([1]);
    case 'order-10207':
      return pick([0, 2]);
    case 'so-5521':
      return pick([0, 1, 2], 10);
    case 'so-5408':
      return pick([0], 10);
    default:
      return lines;
  }
}

const DEMO_TOWNS: Record<string, string> = {
  '101': 'Reykjavík',
  '105': 'Reykjavík',
  '201': 'Kópavogur',
  '600': 'Akureyri',
};
const DEMO_REGISTER: EldraAddressSuggestion[] = [
  { street: 'Laugavegur 1', postcode: '101', city: 'Reykjavík' },
  { street: 'Laugavegur 12', postcode: '101', city: 'Reykjavík' },
  { street: 'Laugarnesvegur 3', postcode: '105', city: 'Reykjavík' },
  { street: 'Bæjarlind 8', postcode: '201', city: 'Kópavogur' },
  { street: 'Hafnarstræti 5', postcode: '600', city: 'Akureyri' },
];

/** The register's two reads over a few Icelandic addresses: "lau" and "600" fill something in. */
export const demoAddressLookup: EldraAddressLookup = {
  lookupPostcode: async (country, code) => {
    const city = country.toUpperCase() === 'IS' ? DEMO_TOWNS[code.trim()] : undefined;
    return city ? { city } : null;
  },
  suggestAddresses: async (country, text) => {
    const typed = text.trim().toLowerCase();
    if (country.toUpperCase() !== 'IS' || typed.length < 3) return [];
    return DEMO_REGISTER.filter(({ street }) => street.toLowerCase().startsWith(typed));
  },
};

export { DEMO_DATA_TYPES } from './accountDemoData';

/** An in-memory account, for Storybook and block specs. Every write succeeds a tick later. */
export function createDemoAccount(options: DemoAccountOptions): StorefrontAccount {
  const mode = options.mode ?? 'consumer';
  const available = mode !== 'unavailable';
  const currency = options.currency ?? 'USD';
  const session = shallowRef<AccountSession | null>(null);
  const signInUnavailable = shallowRef(false);
  let profile: AccountProfile = {
    email: 'avery@example.com',
    firstName: 'Avery',
    lastName: 'Lindqvist',
    phone: mode === 'business' ? '' : '+1 503 555 0142',
    phoneEditable: mode !== 'business',
    // A personal login signs in with an emailed code; a business login keeps its password.
    signInMethod: mode === 'business' ? 'PASSWORD' : 'CODE',
    activeCustomer: mode === 'business' ? COMPANY : CONSUMER,
    customers: [mode === 'business' ? COMPANY : CONSUMER],
  };
  let addresses: AccountAddress[] = [
    {
      id: 'addr-home',
      name: 'Home',
      addressLine1: '418 Alder Street',
      addressLine2: 'Apt 3',
      postalCode: '97205',
      city: 'Portland',
      countryCode: 'US',
      phone: '+1 503 555 0142',
      isDefault: true,
    },
    {
      id: 'addr-studio',
      name: 'Studio',
      addressLine1: '22 Water Avenue',
      addressLine2: '',
      postalCode: '97214',
      city: 'Portland',
      countryCode: 'US',
      phone: '',
      isDefault: false,
    },
  ];
  let cards: AccountCard[] = [
    { id: 'card-visa', brand: 'VISA', last4: '4242', expiryMonth: 3, expiryYear: 2029 },
    { id: 'card-mc', brand: 'MASTERCARD', last4: '5100', expiryMonth: 11, expiryYear: 2027 },
  ];
  let favourites: AccountFavourite[] = (options.favourites ?? []).map((productId) => ({
    productId,
    variantId: null,
    addedAt: '2026-11-02T09:00:00Z',
  }));
  const orders: AccountOrderSummary[] = [
    {
      id: 'order-10482',
      kind: 'ORDER',
      number: '10482',
      channel: 'ONLINE_STORE',
      placedAt: '2026-09-18T10:12:00Z',
      currency,
      total: 244,
      status: 'SHIPPED',
    },
    {
      id: 'order-10391',
      kind: 'ORDER',
      number: '10391',
      channel: 'POS',
      placedAt: '2026-08-02T15:40:00Z',
      currency,
      total: 64,
      status: 'PAID',
    },
    {
      id: 'order-10207',
      kind: 'ORDER',
      number: '10207',
      channel: 'ONLINE_STORE',
      placedAt: '2026-05-21T08:03:00Z',
      currency,
      total: 180,
      status: 'DELIVERED',
    },
  ];
  const salesOrders: AccountOrderSummary[] =
    mode === 'business'
      ? [
          {
            id: 'so-5521',
            kind: 'SALES_ORDER',
            number: '5521',
            channel: 'ON_ACCOUNT',
            placedAt: '2026-10-04T09:30:00Z',
            currency,
            total: 2440,
            status: 'OPEN',
          },
          {
            id: 'so-5408',
            kind: 'SALES_ORDER',
            number: '5408',
            channel: 'ON_ACCOUNT',
            placedAt: '2026-09-12T13:05:00Z',
            currency,
            total: 1480,
            status: 'DELIVERED',
          },
        ]
      : [];

  const after = async <T>(data: T): Promise<AccountResult<T>> => {
    await nextTick();
    if (!available) return { ok: false, reason: 'unavailable' };
    if (session.value !== null && !session.value.signedIn)
      return { ok: false, reason: 'signed-out' };
    return { ok: true, data };
  };
  /** A refusal, after the same tick and the same signed-out check every answer has. */
  const refuse = async <T>(
    failure: Extract<AccountResult<never>, { ok: false }>
  ): Promise<AccountResult<T>> => {
    const gate = await after(null);
    return gate.ok ? failure : gate;
  };

  const dataTypes = options.dataTypes ?? DEMO_DATA_TYPES;
  const dataRevealed = options.dataRevealed ?? true;
  let dataEntries = demoDataEntries();
  let dataEntryCount = 0;
  const dataDisabled = { ok: false, reason: 'unavailable', errorId: 'FEATURE_DISABLED' } as const;
  const typeOf = (key: string): DataType | undefined =>
    dataTypes === 'disabled' ? undefined : dataTypes.find((type) => type.key === key);
  /** An entry as the shopper's list answers it: today's fields only, private ones maybe hidden. */
  const shownEntry = (stored: StoredDataEntry, type: DataType): DataEntry => {
    const values: DataEntry['values'] = {};
    for (const field of type.fields) {
      const value = stored.values[field.key];
      if (value === undefined || value === null) continue;
      values[field.key] =
        field.sensitive && !dataRevealed
          ? { hidden: true }
          : { value: Array.isArray(value) ? [...value] : value };
    }
    return {
      id: stored.id,
      typeKey: stored.typeKey,
      ...(stored.label === undefined ? {} : { label: stored.label }),
      values,
      sensitive: type.fields.filter((field) => field.sensitive).map((field) => field.key),
      updatedAt: stored.updatedAt,
    };
  };
  /** Whether a save sets a private value: gives one that is not cleared or kept as stored. */
  const setsPrivateValue = (
    type: DataType,
    stored: StoredDataEntry | undefined,
    given: Record<string, DataEntryValue>
  ): boolean =>
    type.fields.some((field) => {
      if (!field.sensitive || given[field.key] === undefined || given[field.key] === null) {
        return false;
      }
      const checked = checkDataValue(field, given[field.key]!);
      const kept = 'value' in checked ? checked.value : given[field.key];
      return JSON.stringify(kept) !== JSON.stringify(stored?.values[field.key] ?? null);
    });
  /** The refusal the platform would give a save, or the label and values it would keep. */
  const checkDataEntry = (
    type: DataType,
    stored: StoredDataEntry | undefined,
    input: DataEntryInput
  ):
    | { ok: true; label?: string; values: Record<string, DataEntryValue> }
    | Extract<AccountResult<never>, { ok: false }> => {
    const setsPrivate = setsPrivateValue(type, stored, input.values);
    if (setsPrivate && !dataRevealed) {
      return { ok: false, reason: 'reauth', errorId: 'SHOP_REAUTH_REQUIRED' };
    }
    const label = input.label === undefined ? stored?.label : input.label.trim();
    if ((type.entries === 'MANY' && !label) || (label?.length ?? 0) > 80) {
      return {
        ok: false,
        reason: 'invalid',
        errorId: 'DATA_ENTRY_LABEL_INVALID',
        fields: { label: label ? 'LENGTH' : 'REQUIRED' },
      };
    }
    const checked = checkDataValues(type, stored?.values ?? {}, input.values);
    if ('refused' in checked) {
      return {
        ok: false,
        reason: 'invalid',
        errorId: 'DATA_TYPE_VALUES_INVALID',
        fields: checked.refused,
      };
    }
    if (setsPrivate && input.consent === undefined) {
      return { ok: false, reason: 'invalid', errorId: 'DATA_ENTRY_CONSENT_REQUIRED' };
    }
    if (setsPrivate && input.consent?.noticeVersion !== DEMO_CONSENT_NOTICE.version) {
      return { ok: false, reason: 'conflict', errorId: 'DATA_ENTRY_CONSENT_CHANGED' };
    }
    return { ok: true, ...(label ? { label } : {}), values: checked.values };
  };
  /** A company's buyer reads the company's entries; only its admin changes them. */
  const dataWriteRefusal = (): Extract<AccountResult<never>, { ok: false }> | null => {
    if (dataTypes === 'disabled') return dataDisabled;
    return profile.activeCustomer?.role === 'BUYER'
      ? { ok: false, reason: 'forbidden', errorId: 'ACCOUNT_ADMIN_REQUIRED' }
      : null;
  };
  const endSession = async (): Promise<AccountResult<null>> => {
    const result = await after(null);
    if (result.ok) session.value = SIGNED_OUT;
    return result;
  };

  return {
    available,
    addressLookup: available ? demoAddressLookup : null,
    signInUnavailable,
    session,
    loadSession: async () => {
      await nextTick();
      if (mode === 'no-accounts') signInUnavailable.value = true;
      session.value = sessionFor(mode);
      return session.value;
    },
    signInHref: (returnTo) => `/_eldra/account/login?returnTo=${encodeURIComponent(returnTo)}`,
    reauthHref: (returnTo) =>
      `/_eldra/account/login?returnTo=${encodeURIComponent(returnTo)}&reauth=1`,
    // The demo's checkout is a page of this site, which needs no handoff: every demo shopper checks out as a guest.
    checkoutHandoff: async () => null,
    signOut: endSession,
    profile: () => after(profile),
    updateProfile: (patch) => {
      profile = { ...profile, ...patch };
      return after(profile);
    },
    requestPasswordMail: () => after(null),
    signOutEverywhere: endSession,
    deleteAccount: async () => {
      if (mode === 'business') {
        await nextTick();
        return { ok: false, reason: 'conflict', errorId: 'ACCOUNT_DELETE_BUSINESS_LOGIN' };
      }
      return endSession();
    },
    addresses: () => after([...addresses]),
    saveAddress: (id, input) => {
      const saved: AccountAddress = {
        ...input,
        id: id ?? `addr-${addresses.length + 1}-${Date.now()}`,
        isDefault: input.isDefault === true || addresses.length === 0,
      };
      const others = addresses
        .filter((address) => address.id !== saved.id)
        .map((address) => (saved.isDefault ? { ...address, isDefault: false } : address));
      addresses = saved.isDefault ? [saved, ...others] : [...others, saved];
      return after(saved);
    },
    deleteAddress: (id) => {
      const removed = addresses.find((address) => address.id === id);
      addresses = addresses.filter((address) => address.id !== id);
      if (removed?.isDefault && addresses[0]) addresses[0] = { ...addresses[0], isDefault: true };
      return after(null);
    },
    favourites: () => after([...favourites]),
    addFavourite: (productId, variantId) => {
      const kept = favourites.find((favourite) => favourite.productId === productId);
      const saved: AccountFavourite = kept
        ? { ...kept, variantId: variantId ?? kept.variantId }
        : { productId, variantId: variantId ?? null, addedAt: new Date().toISOString() };
      favourites = kept
        ? favourites.map((favourite) => (favourite.productId === productId ? saved : favourite))
        : [saved, ...favourites];
      return after(saved);
    },
    removeFavourite: (productId) => {
      favourites = favourites.filter((favourite) => favourite.productId !== productId);
      return after(null);
    },
    // The demo account keeps no cart of its own: the cart on screen stays as it is.
    mergeCart: (cartId) => after({ cartId, merged: false, paymentPending: false, leftOut: [] }),
    cards: () => after([...cards]),
    deleteCard: (id) => {
      cards = cards.filter((card) => card.id !== id);
      return after(null);
    },
    orders: (kind, page) => {
      const all = kind === 'SALES_ORDER' ? salesOrders : orders;
      const start = (page - 1) * ACCOUNT_ORDERS_PAGE_SIZE;
      return after({
        items: all.slice(start, start + ACCOUNT_ORDERS_PAGE_SIZE),
        page,
        totalPages: Math.max(1, Math.ceil(all.length / ACCOUNT_ORDERS_PAGE_SIZE)),
        total: all.length,
      });
    },
    // A copy each time, so a caller that changes what it was given changes nothing here.
    dataTypes: () =>
      dataTypes === 'disabled'
        ? refuse(dataDisabled)
        : after(JSON.parse(JSON.stringify(dataTypes)) as DataType[]),
    dataEntries: () => {
      if (dataTypes === 'disabled') return refuse(dataDisabled);
      const items = dataEntries.flatMap((stored) => {
        const type = typeOf(stored.typeKey);
        return type ? [shownEntry(stored, type)] : [];
      });
      return after({ items, revealed: dataRevealed });
    },
    saveDataEntry: (id, typeKey, input) => {
      const refusal = dataWriteRefusal();
      if (refusal) return refuse(refusal);
      const stored = id === null ? undefined : dataEntries.find((entry) => entry.id === id);
      if (id !== null && stored === undefined) {
        return refuse({ ok: false, reason: 'not-found', errorId: 'DATA_ENTRY_NOT_FOUND' });
      }
      const type = typeOf(stored?.typeKey ?? typeKey);
      if (type === undefined) {
        return refuse({ ok: false, reason: 'not-found', errorId: 'DATA_TYPE_NOT_FOUND' });
      }
      const limit = DATA_ENTRY_LIMIT[type.entries];
      if (
        stored === undefined &&
        dataEntries.filter((e) => e.typeKey === type.key).length >= limit
      ) {
        return refuse({
          ok: false,
          reason: 'conflict',
          errorId: 'DATA_ENTRY_LIMIT_REACHED',
          limit,
        });
      }
      const checked = checkDataEntry(type, stored, input);
      if (!checked.ok) return refuse(checked);
      const saved: StoredDataEntry = {
        id: stored?.id ?? `data-${type.key}-${(dataEntryCount += 1)}`,
        typeKey: type.key,
        ...(checked.label === undefined ? {} : { label: checked.label }),
        values: checked.values,
        updatedAt: new Date().toISOString(),
      };
      dataEntries = stored
        ? dataEntries.map((entry) => (entry.id === saved.id ? saved : entry))
        : [...dataEntries, saved];
      return after(shownEntry(saved, type));
    },
    removeDataEntry: (id) => {
      const refusal = dataWriteRefusal();
      if (refusal) return refuse(refusal);
      if (!dataEntries.some((entry) => entry.id === id)) {
        return refuse({ ok: false, reason: 'not-found', errorId: 'DATA_ENTRY_NOT_FOUND' });
      }
      dataEntries = dataEntries.filter((entry) => entry.id !== id);
      return after(null);
    },
    dataConsentNotice: () =>
      dataTypes === 'disabled' ? refuse(dataDisabled) : after(DEMO_CONSENT_NOTICE),
    order: async (id, kind) => {
      const summary = (kind === 'SALES_ORDER' ? salesOrders : orders).find(
        (order) => order.id === id
      );
      if (summary === undefined) {
        await nextTick();
        return { ok: false, reason: 'not-found', errorId: 'ACCOUNT_ORDER_NOT_FOUND' };
      }
      return after(
        orderFrom(
          linesOf(options.lines, id),
          summary,
          summary.channel === 'ONLINE_STORE' ? 0 : null
        )
      );
    },
  };
}
