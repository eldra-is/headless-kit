import { shallowRef, type Ref } from 'vue';
import {
  createAddressLookup,
  createEldraAccountSession,
  ELDRA_SAME_ORIGIN_LOOKUP_PATH,
  EldraHttpError,
  isReauthRequired,
  type EldraAccountSession,
  type EldraAccountSessionClient,
  type EldraAddressLookup,
  type EldraClient,
} from '@eldrajs/sdk';
import type { StorefrontMedia } from './types';
import {
  mapConsentNotice,
  mapDataEntry,
  mapDataType,
  type ConsentNotice,
  type DataEntry,
  type DataEntryInput,
  type DataType,
} from './dataTypes';

// Blocks may not import `@eldrajs/sdk` themselves (test/starter.spec.ts), so the one helper they need
// comes from here.
export { safeReturnTo } from '@eldrajs/sdk';

/**
 * **My account**, in the theme's own view types (docs/my-account.md). The platform holds the
 * session; this site holds one HttpOnly cookie, which the site router sends with every
 * `/_eldra/account/*` and `/_eldra/api/*` request. So none of this runs at build time and none of
 * it is prerendered: an account block renders its signed-out shell into the static file and reads
 * the session after mount, the way `wishlist` reads the shopper's saved list.
 *
 * Every call answers an `AccountResult` and never throws: a refusal is a reason a block can say
 * something about. Money is in major units, as everywhere in this theme.
 */

/**
 * Why an account call did not answer. `signed-out` also marks the session as signed out. `reauth`
 * does not: the person is signed in, but deleting the account or a saved card needs a sign-in from
 * the last 15 minutes, so send them to `reauthHref` and offer the action again when they are back.
 */
export type AccountFailure =
  | 'signed-out'
  | 'reauth'
  | 'not-found'
  | 'invalid'
  | 'forbidden'
  | 'conflict'
  | 'too-soon'
  | 'unavailable'
  | 'failed';

export type AccountResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      reason: AccountFailure;
      errorId?: string;
      field?: string;
      limit?: number;
      /**
       * Why each refused field was refused (`DATA_TYPE_VALUES_INVALID`): field key to the platform's
       * reason, `REQUIRED`, `TOO_LONG`, `PATTERN_MISMATCH` and the rest. A refused label
       * (`DATA_ENTRY_LABEL_INVALID`) is here as `label`, with `REQUIRED` or `LENGTH`.
       */
      fields?: Record<string, string>;
    };

export interface AccountCustomer {
  id: string;
  name: string;
  /** `COMPANY`, `PERSON` or `FOREIGN`. */
  type: string;
  /** `BUYER` or `ADMIN`, when known. A company's buyer may read its addresses, not change them. */
  role?: string;
  number?: string;
}

export interface AccountSession {
  signedIn: boolean;
  user: { email: string; firstName: string; lastName: string } | null;
  activeCustomer: AccountCustomer | null;
  customers: AccountCustomer[];
}

export type AccountSignInMethod = 'CODE' | 'PASSWORD';

export interface AccountProfile {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  /** Only a consumer's own phone is theirs to change. */
  phoneEditable: boolean;
  /**
   * How the login signs in: `CODE` (an emailed code, a personal login, no password) or `PASSWORD`
   * (a business login). `null` when the platform does not say (an older one): treat it as before,
   * with a password.
   */
  signInMethod: AccountSignInMethod | null;
  activeCustomer: AccountCustomer | null;
  customers: AccountCustomer[];
}

export type AccountProfilePatch = {
  firstName?: string;
  lastName?: string;
  phone?: string;
};

export interface AccountAddress {
  id: string;
  name: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
  countryCode: string;
  phone: string;
  isDefault: boolean;
}

export type AccountAddressInput = Omit<AccountAddress, 'id' | 'isDefault'> & {
  isDefault?: boolean;
};

/**
 * A card the person saved on the payment provider's page when paying signed in. Never a number or a
 * token: the brand code, the last four digits and the expiry, each empty or 0 when unknown.
 */
export interface AccountCard {
  id: string;
  /** The platform's brand (`VISA`, `MASTERCARD`); `''` when unknown. `cardBrandName` words it. */
  brand: string;
  /** The last four digits; `''` when unknown. */
  last4: string;
  /** 1 to 12; 0 when unknown. */
  expiryMonth: number;
  /** Four digits; 0 when unknown. */
  expiryYear: number;
}

/** A product the person keeps on their account's favourites (the theme's wishlist, signed in). */
export interface AccountFavourite {
  productId: string;
  /** The variant they chose; `null` when they kept the product alone. */
  variantId: string | null;
  addedAt: string;
}

/** Why a line of the account's cart was not added at sign-in. */
export type AccountCartLeftOutReason =
  | 'NOT_SOLD_IN_CURRENCY'
  | 'UNAVAILABLE'
  | 'INSUFFICIENT_STOCK';

/** A line of the account's cart that sign-in could not add to the cart on screen. */
export interface AccountCartLeftOut {
  productId: string;
  variantId: string;
  quantity: number;
  title: string;
  /** One of `AccountCartLeftOutReason`, or a reason a newer platform added, as it came. */
  reason: string;
}

/**
 * What the sign-in's cart step answered (`POST /account/v1/cart/merge`, docs/my-account.md,
 * "Favourites and the cart at sign-in"). `cartId` is the cart to keep using: the one sent, or the
 * account's own when none was sent; `null` when none was sent and the account has none.
 */
export interface AccountCartMerge {
  cartId: string | null;
  /** The account's other cart was merged into this one and closed. */
  merged: boolean;
  /** An order is waiting for payment on one of the two carts, so nothing was merged. */
  paymentPending: boolean;
  leftOut: AccountCartLeftOut[];
}

export type AccountOrderKind = 'ORDER' | 'SALES_ORDER';

export interface AccountOrderSummary {
  id: string;
  kind: AccountOrderKind;
  /** The shop's own order number, as text. */
  number: string;
  /** `ONLINE_STORE`, `POS` (the shop's till) or `ON_ACCOUNT` (a sales order). */
  channel: string;
  placedAt: string;
  currency: string;
  total: number;
  /** The platform's status word (`PAID`, `SHIPPED`, `OPEN`); `null` when it sent none. */
  status: string | null;
}

export interface AccountOrderPage {
  items: AccountOrderSummary[];
  page: number;
  totalPages: number;
  total: number;
}

export interface AccountOrderLine {
  id: string;
  title: string;
  variantLabel: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  image: StorefrontMedia | null;
}

export interface AccountOrderDetail {
  id: string;
  kind: AccountOrderKind;
  number: string;
  channel: string;
  placedAt: string;
  currency: string;
  status: string | null;
  lines: AccountOrderLine[];
  totals: {
    subtotal: number;
    discount: number;
    shipping: number | null;
    tax: number;
    giftCard: number;
    total: number;
  };
  /** The delivery address, one line per entry; `[]` for none (a till sale). */
  address: string[];
  /** How it is delivered: `HOME`, `PICKUP_POINT`, `POST_OFFICE`, `STORE`, with the carrier and place. */
  delivery: { kind: string; carrier?: string; place?: string } | null;
  /** A sales order's purchase order number. */
  reference?: string;
}

export interface StorefrontAccount {
  /**
   * Whether this site can sign anyone in: a deployed site Eldra's router serves. False under
   * `nuxi dev`, on a preview, on a host of your own and in the page builder.
   */
  available: boolean;
  /**
   * True once the session read found that this host signs nobody in although `available` said it
   * would: `/_eldra/account/session` answers 404 (no router in front, or the shop has no customer
   * accounts), something that is not the router's answer, `FEATURE_DISABLED` or 503. Blocks then
   * show the calm "not available" state, never an error.
   */
  signInUnavailable: Readonly<Ref<boolean>>;
  /** Who is signed in; `null` until `loadSession()` has answered (and for good when unavailable). */
  session: Readonly<Ref<AccountSession | null>>;
  /** Reads the session once per page (later calls share the read); `null` when it cannot be read. */
  loadSession(): Promise<AccountSession | null>;
  /**
   * Where a "Sign in" link goes: the platform's sign-in, in the page's language, which comes back to
   * `returnTo`. It is also the way to create an account: where the shop's registration is open, a
   * first sign-in with an emailed code makes one.
   */
  signInHref(returnTo: string): string;
  /**
   * Where a `reauth` refusal sends the person: the same sign-in, asked to sign in again although
   * they are signed in (`reauth=1`), with their email filled in when given.
   */
  reauthHref(returnTo: string, email?: string): string;
  signOut(): Promise<AccountResult<null>>;
  profile(): Promise<AccountResult<AccountProfile>>;
  updateProfile(patch: AccountProfilePatch): Promise<AccountResult<AccountProfile>>;
  requestPasswordMail(): Promise<AccountResult<null>>;
  signOutEverywhere(): Promise<AccountResult<null>>;
  /** Deletes a consumer's account; `reauth` when the sign-in is too old for it. */
  deleteAccount(): Promise<AccountResult<null>>;
  addresses(): Promise<AccountResult<AccountAddress[]>>;
  /** Creates an address (`id` null) or changes one. */
  saveAddress(
    id: string | null,
    input: AccountAddressInput
  ): Promise<AccountResult<AccountAddress>>;
  deleteAddress(id: string): Promise<AccountResult<null>>;
  /**
   * The register's postcode and address reads on this site's own host (`/_eldra/postcodes`,
   * `/_eldra/addresses`), for `AddressFields`; `null` where the site is not behind Eldra's router.
   */
  addressLookup: EldraAddressLookup | null;
  /** The person's saved cards, newest first; `[]` for none. */
  cards(): Promise<AccountResult<AccountCard[]>>;
  /**
   * Removes a saved card. `errorId` `PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE` (503): the provider
   * kept it, try again; `PAYMENT_SAVED_CARD_NOT_FOUND` (404): it is gone already. `reauth` when the
   * sign-in is too old for it.
   */
  deleteCard(id: string): Promise<AccountResult<null>>;
  orders(kind: AccountOrderKind, page: number): Promise<AccountResult<AccountOrderPage>>;
  order(id: string, kind: AccountOrderKind): Promise<AccountResult<AccountOrderDetail>>;
  /**
   * A code that signs the hosted checkout in as this customer for `cartId` (docs/my-account.md, "The
   * checkout handoff"): single use, 60 seconds, carried in the checkout link's fragment. `null` when
   * nobody is signed in or this site signs nobody in; rejects on any other refusal. The cart calls it
   * (`app/storefront/checkout.ts`); a block has no reason to.
   */
  checkoutHandoff(cartId: string, options?: { signal?: AbortSignal }): Promise<string | null>;
  /** The person's favourites, newest first; a product the shop no longer sells is left out. */
  favourites(): Promise<AccountResult<AccountFavourite[]>>;
  /**
   * Keeps a product (idempotent). A new one on a full list is `conflict` with `errorId`
   * `ACCOUNT_FAVOURITE_LIMIT` and the list's `limit`.
   */
  addFavourite(productId: string, variantId?: string): Promise<AccountResult<AccountFavourite>>;
  /** Takes a product off; succeeds when it was not on the list. */
  removeFavourite(productId: string): Promise<AccountResult<null>>;
  /**
   * The cart step of a sign-in, for the active customer: `cartId` is the cart on screen (its token
   * goes with it), `null` when there is none. The sign-in sync (`./accountSync.ts`) calls it; a
   * block has no reason to. Refusals keep their `errorId`: `CART_NOT_FOUND`, `CART_ACCESS_DENIED`,
   * `CART_CUSTOMER_UNAVAILABLE`, `CART_CUSTOMER_PRICES_OFF`, `CART_MERGE_UNAVAILABLE`,
   * `CART_PRICES_UNAVAILABLE`.
   */
  mergeCart(cartId: string | null): Promise<AccountResult<AccountCartMerge>>;
  /**
   * The shop's data types kept on accounts, in the page's language (a public read: the same for
   * everyone). `unavailable` with `FEATURE_DISABLED` when the shop keeps no saved data.
   */
  dataTypes(): Promise<AccountResult<DataType[]>>;
  /**
   * The active customer's saved entries, oldest first. `revealed` false: every private value is
   * `{ hidden: true }`, and a sign-in from the last 15 minutes (`reauthHref`) shows them.
   */
  dataEntries(): Promise<AccountResult<{ items: DataEntry[]; revealed: boolean }>>;
  /**
   * Creates an entry of `typeKey` (`id` null) or changes one. A change sends `input.values` as they
   * are: only the fields the shopper changed, a null to clear one, never a hidden value. Refusals keep
   * their `errorId`: `invalid` with `fields` (`DATA_TYPE_VALUES_INVALID`, `DATA_ENTRY_LABEL_INVALID`)
   * or `DATA_ENTRY_CONSENT_REQUIRED`; `conflict` with `limit` (`DATA_ENTRY_LIMIT_REACHED`),
   * `DATA_ENTRY_CONSENT_CHANGED` (show the current notice), `DATA_ENTRY_CHANGED`, `DATA_TYPE_CHANGED`
   * (read again and resend); `reauth` to set a private value on an old sign-in; `forbidden`
   * (`ACCOUNT_ADMIN_REQUIRED`) for a company's buyer; `unavailable` with
   * `DATA_ENTRY_VAULT_UNAVAILABLE` (try again).
   */
  saveDataEntry(
    id: string | null,
    typeKey: string,
    input: DataEntryInput
  ): Promise<AccountResult<DataEntry>>;
  /** Removes an entry and its private values. */
  removeDataEntry(id: string): Promise<AccountResult<null>>;
  /**
   * The sentence to show beside an unticked box before a private value is saved, in the page's
   * language; never a theme text. `unavailable` (`DATA_ENTRY_CONSENT_NOTICE_UNAVAILABLE`) when it
   * cannot be had: no private value can be saved until it can.
   */
  dataConsentNotice(): Promise<AccountResult<ConsentNotice>>;
}

/** The orders a page lists at once. */
export const ACCOUNT_ORDERS_PAGE_SIZE = 10;

/** Where the starter's account pages are (`pages/account*.page.json`, `sign-in`). */
export const ACCOUNT_PATHS = {
  signIn: '/sign-in',
  profile: '/account',
  orders: '/account-orders',
  order: '/account-order',
  addresses: '/account-addresses',
  data: '/account-data',
} as const;

const dataTypesRead = new WeakMap<StorefrontAccount, Promise<boolean>>();

/**
 * Whether the shop keeps a data type on accounts, for the account navigation's Saved details link:
 * read once per visit and account source, so every account page after the first asks nothing. A
 * failed read answers false and is not kept, so a later page asks again.
 */
export function hasAccountDataTypes(account: StorefrontAccount): Promise<boolean> {
  const kept = dataTypesRead.get(account);
  if (kept) return kept;
  const read = account
    .dataTypes()
    .then((result) => {
      // Kept for the visit only when it is settled: a list, or a shop without saved data. Any
      // other refusal may pass, so the next page asks again.
      if (!result.ok && result.errorId !== 'FEATURE_DISABLED') dataTypesRead.delete(account);
      return result.ok && result.data.length > 0;
    })
    .catch(() => {
      dataTypesRead.delete(account);
      return false;
    });
  dataTypesRead.set(account, read);
  return read;
}

/** `/account-order?id=…`, with the kind for a sales order. */
export function accountOrderHref(order: { id: string; kind: AccountOrderKind }): string {
  const query = new URLSearchParams({ id: order.id });
  if (order.kind === 'SALES_ORDER') query.set('kind', 'SALES_ORDER');
  return `${ACCOUNT_PATHS.order}?${query.toString()}`;
}

/** A session that says nobody is signed in. */
export const SIGNED_OUT: AccountSession = {
  signedIn: false,
  user: null,
  activeCustomer: null,
  customers: [],
};

/** Whether the login buys for a company: it has sales orders, and only an admin changes addresses. */
export function isBusinessLogin(session: AccountSession | null): boolean {
  return (session?.customers ?? []).some((customer) => customer.type !== 'PERSON');
}

/** The refusal an account call met, as a reason a block can word. */
export function accountFailure(caught: unknown): Extract<AccountResult<never>, { ok: false }> {
  if (!(caught instanceof EldraHttpError)) return { ok: false, reason: 'failed' };
  const errorId = caught.errorId;
  const field = typeof caught.errors?.field === 'string' ? caught.errors.field : undefined;
  const limit = typeof caught.errors?.limit === 'number' ? caught.errors.limit : undefined;
  const fields = refusedFields(errorId, caught.errors);
  const detail = {
    ...(errorId ? { errorId } : {}),
    ...(field ? { field } : {}),
    ...(limit === undefined ? {} : { limit }),
    ...(fields ? { fields } : {}),
  };
  const reason: AccountFailure = (() => {
    if (caught.status === 401) return 'signed-out';
    if (isReauthRequired(caught)) return 'reauth';
    if (errorId === 'FEATURE_DISABLED') return 'unavailable';
    switch (caught.status) {
      case 400:
      case 422:
        return 'invalid';
      case 403:
        return 'forbidden';
      case 404:
        return 'not-found';
      case 409:
        return 'conflict';
      case 429:
        return 'too-soon';
      case 503:
        return 'unavailable';
      default:
        return 'failed';
    }
  })();
  return { ok: false, reason, ...detail };
}

/** A data entry refusal's reasons by field; other refusals' `errors.fields` is a list of names. */
function refusedFields(
  errorId: string | undefined,
  errors: Readonly<Record<string, unknown>> | undefined
): Record<string, string> | undefined {
  if (errorId === 'DATA_ENTRY_LABEL_INVALID') {
    return typeof errors?.reason === 'string' ? { label: errors.reason } : undefined;
  }
  if (errorId !== 'DATA_TYPE_VALUES_INVALID') return undefined;
  const raw = errors?.fields;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const fields = Object.fromEntries(
    Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  );
  return Object.keys(fields).length > 0 ? fields : undefined;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function toCustomer(raw: unknown): AccountCustomer | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.id !== 'string' || typeof record.name !== 'string') return null;
  return {
    id: record.id,
    name: record.name,
    type: text(record.type) || 'PERSON',
    ...(typeof record.role === 'string' ? { role: record.role } : {}),
    ...(typeof record.number === 'string' && record.number ? { number: record.number } : {}),
  };
}

function toSession(raw: EldraAccountSession): AccountSession {
  return {
    signedIn: raw.signedIn,
    user: raw.user,
    activeCustomer: raw.activeCustomer,
    customers: raw.customers,
  };
}

export function mapProfile(raw: unknown): AccountProfile {
  const record = (raw ?? {}) as Record<string, unknown>;
  const user = (record.user ?? {}) as Record<string, unknown>;
  const customers = Array.isArray(record.customers)
    ? record.customers.flatMap((entry) => toCustomer(entry) ?? [])
    : [];
  return {
    email: text(user.email),
    firstName: text(user.firstName),
    lastName: text(user.lastName),
    phone: text(user.phone),
    phoneEditable: user.phoneEditable === true,
    signInMethod:
      record.signInMethod === 'CODE' || record.signInMethod === 'PASSWORD'
        ? record.signInMethod
        : null,
    activeCustomer: toCustomer(record.activeCustomer),
    customers,
  };
}

export function mapAddress(raw: unknown): AccountAddress {
  const record = (raw ?? {}) as Record<string, unknown>;
  return {
    id: text(record.id),
    name: text(record.name),
    addressLine1: text(record.addressLine1),
    addressLine2: text(record.addressLine2),
    postalCode: text(record.postalCode),
    city: text(record.city),
    countryCode: text(record.countryCode) || 'IS',
    phone: text(record.phone),
    isDefault: record.isDefault === true,
  };
}

export function mapCard(raw: unknown): AccountCard {
  const record = (raw ?? {}) as Record<string, unknown>;
  return {
    id: text(record.id),
    brand: text(record.brand),
    last4: text(record.last4),
    expiryMonth: number(record.expiryMonth),
    expiryYear: number(record.expiryYear),
  };
}

export function mapFavourite(raw: unknown): AccountFavourite {
  const record = (raw ?? {}) as Record<string, unknown>;
  return {
    productId: text(record.productId),
    variantId: text(record.variantId) || null,
    addedAt: text(record.addedAt),
  };
}

export function mapCartMerge(raw: unknown): AccountCartMerge {
  const record = (raw ?? {}) as Record<string, unknown>;
  const cart = record.cart as Record<string, unknown> | undefined;
  const leftOut = Array.isArray(record.leftOut) ? record.leftOut : [];
  return {
    cartId: text(cart?.id) || null,
    merged: record.merged === true,
    paymentPending: record.paymentPending === true,
    leftOut: leftOut.map((entry) => {
      const line = (entry ?? {}) as Record<string, unknown>;
      return {
        productId: text(line.productId),
        variantId: text(line.variantId),
        quantity: number(line.quantity),
        title: text(line.title),
        reason: text(line.reason),
      };
    }),
  };
}

/** The platform's card brands (contract 6.46.0), the same set for every payment provider. */
const CARD_BRANDS: Record<string, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  AMERICAN_EXPRESS: 'American Express',
  MAESTRO: 'Maestro',
  DISCOVER: 'Discover',
  DINERS_CLUB: 'Diners Club',
  JCB: 'JCB',
  UNIONPAY: 'UnionPay',
};

/**
 * A card brand's name: `Visa` for `VISA`. Anything else, empty or a value this theme does not know,
 * is `null`, which leaves the wording to the caller (the theme's "Card"); a raw value is never shown.
 */
export function cardBrandName(brand: string): string | null {
  return Object.hasOwn(CARD_BRANDS, brand) ? CARD_BRANDS[brand]! : null;
}

/** `03/2030`, or `null` when the month or the year is unknown. */
export function cardExpiry(card: Pick<AccountCard, 'expiryMonth' | 'expiryYear'>): string | null {
  const { expiryMonth: month, expiryYear: year } = card;
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1) {
    return null;
  }
  return `${String(month).padStart(2, '0')}/${year}`;
}

export function mapOrderSummary(raw: unknown): AccountOrderSummary {
  const record = (raw ?? {}) as Record<string, unknown>;
  return {
    id: text(record.id),
    kind: record.kind === 'SALES_ORDER' ? 'SALES_ORDER' : 'ORDER',
    number: String(record.orderNumber ?? ''),
    channel: text(record.channel) || 'ONLINE_STORE',
    placedAt: text(record.placedAt),
    currency: text(record.currency),
    total: number(record.totalAmount),
    status: text(record.status) || null,
  };
}

function joinAddress(parts: unknown[]): string[] {
  const [name, address, line2, postalTown, country] = parts.map(text);
  return [name, address, line2, postalTown, country].filter((line): line is string => !!line);
}

/** A web order or till sale (`GET /account/v1/orders/{orderId}`). */
export function mapOrderDetail(raw: unknown): AccountOrderDetail {
  const record = (raw ?? {}) as Record<string, unknown>;
  const shipping = record.shippingAddress as Record<string, unknown> | undefined;
  const delivery = record.delivery as Record<string, unknown> | undefined;
  const lines = Array.isArray(record.lines) ? record.lines : [];
  return {
    id: text(record.id),
    kind: 'ORDER',
    number: String(record.orderNumber ?? ''),
    channel: text(record.channel) || 'ONLINE_STORE',
    placedAt: text(record.placedAt),
    currency: text(record.currency),
    status: text(record.status) || null,
    lines: lines.map((entry, index) => {
      const line = (entry ?? {}) as Record<string, unknown>;
      const title = text(line.productName);
      return {
        id: text(line.variantId) || text(line.sku) || `line-${index}`,
        title,
        variantLabel: text(line.variantName),
        sku: text(line.sku),
        quantity: number(line.quantity),
        unitPrice: number(line.unitPrice),
        lineTotal: number(line.finalPrice),
        image: typeof line.imageUrl === 'string' ? { src: line.imageUrl, alt: title } : null,
      };
    }),
    totals: {
      subtotal: number(record.subtotalAmount),
      discount: number(record.discountAmount),
      shipping: record.channel === 'POS' ? null : number(record.shippingAmount),
      tax: number(record.taxAmount),
      giftCard: number(record.giftCardAmount),
      total: number(record.totalAmount),
    },
    address: shipping
      ? joinAddress([
          shipping.name,
          shipping.address,
          shipping.addressLine2,
          [text(shipping.postalCode), text(shipping.town)].filter(Boolean).join(' '),
          shipping.countryCode,
        ])
      : [],
    delivery:
      delivery && typeof delivery.kind === 'string'
        ? {
            kind: delivery.kind,
            ...(typeof delivery.carrier === 'string' ? { carrier: delivery.carrier } : {}),
            ...(typeof delivery.place === 'string' ? { place: delivery.place } : {}),
          }
        : null,
  };
}

/** A business customer's order on account (`GET /sales-order/v1/{salesOrderId}`). */
export function mapSalesOrderDetail(raw: unknown): AccountOrderDetail {
  const record = (raw ?? {}) as Record<string, unknown>;
  const address = record.delivery as Record<string, unknown> | undefined;
  const lines = Array.isArray(record.lines) ? record.lines : [];
  return {
    id: text(record.id),
    kind: 'SALES_ORDER',
    number: String(record.orderNumber ?? ''),
    channel: 'ON_ACCOUNT',
    placedAt: text(record.placedAt),
    currency: text(record.currency),
    status: text(record.salesStatus) || null,
    lines: lines.map((entry, index) => {
      const line = (entry ?? {}) as Record<string, unknown>;
      const title = text(line.title);
      return {
        id: text(line.lineId) || `line-${index}`,
        title,
        variantLabel: '',
        sku: text(line.sku),
        quantity: number(line.quantity),
        unitPrice: number(line.unitPrice),
        lineTotal: number(line.finalPrice),
        image: typeof line.imageUrl === 'string' ? { src: line.imageUrl, alt: title } : null,
      };
    }),
    totals: {
      subtotal: number(record.subtotalAmount),
      discount: 0,
      shipping: null,
      tax: number(record.taxAmount),
      giftCard: 0,
      total: number(record.totalAmount),
    },
    address: address
      ? joinAddress([
          address.name,
          address.address,
          '',
          [text(address.postalCode), text(address.town)].filter(Boolean).join(' '),
          address.countryCode,
        ])
      : [],
    delivery: null,
    ...(text(record.purchaseOrderNumber) ? { reference: text(record.purchaseOrderNumber) } : {}),
  };
}

export interface GatewayAccountOptions {
  available: boolean;
  /** The page's locale: the language of the platform's sign-in page and of its emailed code. */
  locale: () => string;
  /** The session routes; `createEldraAccountSession()` on the page's own origin by default. */
  session?: EldraAccountSessionClient;
}

/**
 * The account on a deployed site: the session routes on the site's own host and the account API
 * through the same-origin `/_eldra/api` (`useEldraApiBase` in `app/plugins/eldra-storefront.ts`).
 * The client is the plain one, without the content locale and currency the catalogue reads carry.
 */
export function createGatewayAccount(
  client: EldraClient,
  options: GatewayAccountOptions
): StorefrontAccount {
  const sessions = options.session ?? createEldraAccountSession();
  const session = shallowRef<AccountSession | null>(null);
  const signInUnavailable = shallowRef(false);
  let reading: Promise<AccountSession | null> | null = null;

  const loadSession = (): Promise<AccountSession | null> => {
    if (!options.available || typeof window === 'undefined') return Promise.resolve(null);
    reading ??= sessions
      .session()
      .then((answer) => {
        if (answer === null) {
          signInUnavailable.value = true;
          return null;
        }
        session.value = toSession(answer);
        return session.value;
      })
      .catch((caught: unknown) => {
        if (accountFailure(caught).reason === 'unavailable') {
          signInUnavailable.value = true;
          return null;
        }
        reading = null;
        return null;
      });
    return reading;
  };

  /** The customer the calls act for: the session's, for a login that acts for several. */
  const context = (): { headers?: Record<string, string> } => {
    const customerId = session.value?.activeCustomer?.id;
    return customerId ? { headers: { 'X-Customer-Id': customerId } } : {};
  };

  async function call<T>(run: () => Promise<T>): Promise<AccountResult<T>> {
    if (!options.available) return { ok: false, reason: 'unavailable' };
    try {
      return { ok: true, data: await run() };
    } catch (caught: unknown) {
      const failure = accountFailure(caught);
      if (failure.reason === 'signed-out') session.value = SIGNED_OUT;
      return failure;
    }
  }

  const signedOutAfter = async (run: () => Promise<unknown>): Promise<AccountResult<null>> => {
    const result = await call(async () => {
      await run();
      return null;
    });
    if (result.ok) {
      session.value = SIGNED_OUT;
      reading = Promise.resolve(SIGNED_OUT);
    }
    return result;
  };

  return {
    available: options.available,
    // The router serves the reads beside the account routes (site-deploy-worker, "Address lookup").
    addressLookup: options.available
      ? createAddressLookup({ baseUrl: ELDRA_SAME_ORIGIN_LOOKUP_PATH })
      : null,
    signInUnavailable,
    session,
    loadSession,
    signInHref: (returnTo) => sessions.loginUrl(returnTo, { locale: options.locale() }),
    reauthHref: (returnTo, email) =>
      sessions.loginUrl(returnTo, {
        locale: options.locale(),
        reauth: true,
        ...(email ? { email } : {}),
      }),
    signOut: () => signedOutAfter(() => sessions.logout()),
    profile: () => call(async () => mapProfile(await client.account.me(context()))),
    updateProfile: (patch) =>
      call(async () => mapProfile(await client.account.updateMe(patch, context()))),
    requestPasswordMail: () =>
      call(async () => {
        await client.account.requestPasswordMail(context());
        return null;
      }),
    signOutEverywhere: () => signedOutAfter(() => client.account.signOutEverywhere(context())),
    deleteAccount: () => signedOutAfter(() => client.account.deleteMe(context())),
    addresses: () =>
      call(async () => {
        const answer = (await client.account.addresses(context())) as { data?: unknown[] };
        return (answer?.data ?? []).map(mapAddress);
      }),
    saveAddress: (id, input) =>
      call(async () =>
        mapAddress(
          id === null
            ? await client.account.createAddress(input, context())
            : await client.account.updateAddress(id, input, context())
        )
      ),
    deleteAddress: (id) =>
      call(async () => {
        await client.account.deleteAddress(id, context());
        return null;
      }),
    // A card is the person's own, whichever customer they act for, so no `X-Customer-Id`.
    cards: () =>
      call(async () => {
        const answer = (await client.account.cards()) as { data?: unknown[] };
        return (answer?.data ?? []).map(mapCard);
      }),
    deleteCard: (id) =>
      call(async () => {
        await client.account.deleteCard(id);
        return null;
      }),
    orders: (kind, page) =>
      call(async () => {
        // This site's orders and those that record none (WS-1919); a sales order records no site.
        const answer = (await client.account.orders(
          {
            kind,
            page,
            pageSize: ACCOUNT_ORDERS_PAGE_SIZE,
            ...(kind === 'ORDER' ? { site: 'CURRENT' as const } : {}),
          },
          context()
        )) as { data?: unknown[]; meta?: Record<string, unknown> };
        return {
          items: (answer?.data ?? []).map(mapOrderSummary),
          page: number(answer?.meta?.page) || page,
          totalPages: number(answer?.meta?.totalPages),
          total: number(answer?.meta?.total),
        };
      }),
    order: (id, kind) =>
      call(async () =>
        kind === 'SALES_ORDER'
          ? mapSalesOrderDetail(await client.salesOrders.get(id, context()))
          : mapOrderDetail(await client.account.order(id, context()))
      ),
    checkoutHandoff: async (cartId, handoffOptions) => {
      if (!options.available || session.value?.signedIn !== true) return null;
      return sessions.checkoutHandoff(cartId, handoffOptions);
    },
    // Favourites are the person's own, whichever customer they act for, so no `X-Customer-Id`.
    favourites: () =>
      call(async () => {
        const answer = (await client.account.favourites()) as { data?: unknown[] };
        return (answer?.data ?? []).map(mapFavourite);
      }),
    addFavourite: (productId, variantId) =>
      call(async () =>
        mapFavourite(
          await client.account.addFavourite(productId, variantId ? { variantId } : undefined)
        )
      ),
    removeFavourite: (productId) =>
      call(async () => {
        await client.account.deleteFavourite(productId);
        return null;
      }),
    // The cart is the active customer's, so this one carries `X-Customer-Id`.
    mergeCart: (cartId) =>
      call(async () =>
        mapCartMerge(
          await client.account.mergeCart(
            { ...(cartId ? { cartId } : {}), locale: options.locale() },
            context()
          )
        )
      ),
    // The definitions are the shop's, the same for everyone, so no `X-Customer-Id`.
    dataTypes: () =>
      call(async () => {
        const answer = (await client.dataTypes({
          usedOn: 'ACCOUNTS',
          locale: options.locale(),
        })) as {
          data?: unknown[] | null;
        };
        return (answer?.data ?? []).flatMap((raw) => mapDataType(raw) ?? []);
      }),
    // Entries are the active customer's, so these carry `X-Customer-Id`.
    dataEntries: () =>
      call(async () => {
        const answer = (await client.account.dataEntries(context())) as {
          items?: unknown[];
          revealed?: unknown;
        };
        return {
          items: (answer?.items ?? []).flatMap((raw) => mapDataEntry(raw) ?? []),
          revealed: answer?.revealed === true,
        };
      }),
    saveDataEntry: (id, typeKey, input) =>
      call(async () => {
        const body = {
          ...(input.label === undefined ? {} : { label: input.label }),
          values: input.values,
          ...(input.consent ? { consent: { noticeVersion: input.consent.noticeVersion } } : {}),
        };
        const saved = mapDataEntry(
          id === null
            ? await client.account.createDataEntry({ typeKey, ...body }, context())
            : await client.account.updateDataEntry(id, body, context())
        );
        if (saved === null) throw new Error('The saved entry came back unreadable');
        return saved;
      }),
    removeDataEntry: (id) =>
      call(async () => {
        await client.account.removeDataEntry(id, context());
        return null;
      }),
    dataConsentNotice: async () => {
      const result = await call(async () =>
        mapConsentNotice(
          await client.account.dataConsentNotice({ locale: options.locale() }, context())
        )
      );
      if (!result.ok) return result;
      return result.data === null
        ? { ok: false, reason: 'unavailable', errorId: 'DATA_ENTRY_CONSENT_NOTICE_UNAVAILABLE' }
        : { ok: true, data: result.data };
    },
  };
}
