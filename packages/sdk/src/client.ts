import { storeAmountsFromDelivery } from './storeAmounts';
import { appendQueryValue } from './query';
import { readCampaignAttribution } from './attribution';
import { fetchWithRetry, resolveRetryPolicy } from './retry';
import { createCartAccessTokens } from './storage';
import type {
  EldraAccountAddress,
  EldraAccountAddressCreateInput,
  EldraAccountAddressList,
  EldraAccountAddressUpdateInput,
  EldraAccountCardList,
  EldraAccountCartMerge,
  EldraAccountCartMergeOptions,
  EldraAccountDataConsentNotice,
  EldraAccountDataEntry,
  EldraAccountDataEntryCreateInput,
  EldraAccountDataEntryList,
  EldraAccountDataEntryUpdateInput,
  EldraAccountFavourite,
  EldraAccountFavouriteInput,
  EldraAccountFavouriteList,
  EldraAccountMe,
  EldraAccountOrder,
  EldraAccountOrderList,
  EldraAccountOrderListOptions,
  EldraAccountProfileInput,
  EldraCatalogGetProductOptions,
  EldraCatalogListProductsOptions,
  EldraClient,
  EldraClientOptions,
  EldraCmsEntryList,
  EldraCmsResolveEntryListResponse,
  EldraCmsGetEntryByUniqueFieldOptions,
  EldraCmsGetOptions,
  EldraCmsListOptions,
  EldraCmsResolveEntryListOptions,
  EldraFeature,
  EldraFeatureCapabilities,
  EldraFormDefinition,
  EldraFormSubmitInput,
  EldraFormSubmitResult,
  EldraFormTokenResult,
  EldraHttpClient,
  EldraHttpRequest,
  EldraOrganizationDetails,
  EldraOrganizationFeature,
  EldraOrganizationLocales,
  EldraOrganizationOptions,
  EldraOrganizationRegion,
  EldraCheckoutAddress,
  EldraPlatformConfig,
  EldraPlatformReadOptions,
  EldraProductDetails,
  EldraProductList,
  EldraAddCartItemInput,
  EldraAddCartItemsInput,
  EldraCartItemRefusal,
  EldraFilterField,
  EldraLocation,
  EldraBrand,
  EldraCart,
  EldraCartAppliedCode,
  EldraCheckoutUrlOptions,
  EldraCollection,
  EldraCollectionList,
  EldraCollectionListOptions,
  EldraCollectionProductsOptions,
  EldraCategory,
  EldraCreateSalesOrderInput,
  EldraCreateSalesOrderOptions,
  EldraCustomerLocationList,
  EldraCustomerMe,
  EldraDataTypeList,
  EldraDataTypeListOptions,
  EldraDiscountResult,
  EldraErrorId,
  EldraProblemErrors,
  EldraLocaleOptions,
  EldraOrder,
  EldraOrderReadOptions,
  EldraRecoveredBasket,
  EldraSearchOptions,
  EldraSearchResponse,
  EldraStockAvailability,
  EldraStockAvailabilityInput,
  EldraRequestContext,
  EldraRequestOptions,
  EldraSalesOrder,
  EldraSalesOrderList,
  EldraSalesOrderListOptions,
  EldraSalesOrderPreview,
  EldraSalesOrderPreviewInput,
  EldraRetryOptions,
  RuntimeEnv,
  RuntimeValue,
} from './types';

const apiBaseUrlEnvKeys = [
  'ELDRA_API_BASE_URL',
  'VITE_ELDRA_API_BASE_URL',
  'NEXT_PUBLIC_ELDRA_API_BASE_URL',
  'NUXT_PUBLIC_ELDRA_API_BASE_URL',
  'PUBLIC_ELDRA_API_BASE_URL',
] as const;

export const DEFAULT_ELDRA_API_BASE_URL = 'https://web.eldra.app/api';

const orgIdEnvKeys = [
  'ELDRA_ORG_ID',
  'VITE_ELDRA_ORG_ID',
  'NEXT_PUBLIC_ELDRA_ORG_ID',
  'NUXT_PUBLIC_ELDRA_ORG_ID',
  'PUBLIC_ELDRA_ORG_ID',
] as const;

const siteIdEnvKeys = [
  'ELDRA_SITE_ID',
  'VITE_ELDRA_SITE_ID',
  'NEXT_PUBLIC_ELDRA_SITE_ID',
  'NUXT_PUBLIC_ELDRA_SITE_ID',
  'PUBLIC_ELDRA_SITE_ID',
] as const;

/**
 * The operations that take the optional `siteId` query parameter: the reads whose answer is one
 * site's (web contract 6.28.0), and those that leave out what is not shown on it, products limited
 * to other websites and other websites' pages (6.67.0, 6.68.0). Matched on method and path, so a typed
 * method and a plain `request` to the same route behave alike, and every other route — categories,
 * collections themselves, the form subscription confirmations, the cart — never carries it.
 */
const SITE_SCOPED_GET =
  /^\/*(?:cms\/v1\/(?:schema\/[^/]+\/entry(?:\/[^/]+|\/unique\/[^/]+\/[^/]+)?|entry\/[^/]+\/list\/[^/]+)|site\/v1\/(?:theme-messages|design-tokens|site-icons|seo|crawl|site-profile|redirects|forms\/[^/]+)|catalog\/v1\/(?:products\/[^/]+|collections\/[^/]+\/products|filter-fields)|account\/v1\/favourites|search\/v1)\/*$/;
const SITE_SCOPED_POST =
  /^\/*(?:site\/v1\/forms\/[^/]+\/submissions|cms\/v1\/entry-list\/resolve)\/*$/;

/** Whether the route takes `siteId`. `path` is the request's own, before the base URL. */
export function isSiteScopedRoute(method: string, path: string): boolean {
  const bare = path.split('?')[0]!;
  const verb = method.toUpperCase();
  return verb === 'GET'
    ? SITE_SCOPED_GET.test(bare)
    : verb === 'POST' && SITE_SCOPED_POST.test(bare);
}

let defaultClient: EldraClient | undefined;

export class EldraHttpError extends Error {
  readonly status: number;
  readonly statusText: string;
  readonly body: unknown;
  /** The gateway's problem `code`, such as `CONFLICT`, when the body carried one. */
  readonly code: string | undefined;
  /**
   * The gateway's problem `errorId` — the stable identifier for *which* failure this is, such as
   * `CART_INSUFFICIENT_STOCK`. `code` names the class of failure (`CONFLICT`, `VALIDATION`) and
   * several unrelated refusals share one, so a caller that reacts to a specific cause has to read
   * this: a 409 on an add is `{ code: 'CONFLICT', errorId: 'CART_INSUFFICIENT_STOCK' }`, and
   * telling it apart from any other conflict is what lets a storefront say "out of stock" rather
   * than "something went wrong".
   */
  readonly errorId: EldraErrorId | undefined;
  /**
   * The gateway's problem `errors` — the refusal's detail, when the body carried it as an object.
   * For example `salesOrderId` on `SALES_ORDER_CART_ALREADY_ORDERED` or `variantId` on
   * `SALES_ORDER_LINE_INVALID`; a refused discount code names what blocked it here:
   * `errors.blockingCode` on `CART_DISCOUNT_NOT_COMBINABLE`, `errors.limit` on
   * `CART_DISCOUNT_CODES_LIMIT_REACHED`. Its members depend on the `errorId`, so read each as
   * unknown and check its type (or narrow with `isEldraError`).
   */
  readonly errors: Readonly<Record<string, unknown>> | undefined;

  constructor(response: Response, body: unknown) {
    super(`Web Studio request failed with ${response.status} ${response.statusText}`);
    this.name = 'EldraHttpError';
    this.status = response.status;
    this.statusText = response.statusText;
    this.body = body;
    this.code = problemString(body, 'code');
    this.errorId = problemString(body, 'errorId');
    this.errors = problemErrors(body);
  }
}

/**
 * Thrown by `salesOrders.create`, before anything is sent, when the idempotency key is missing or not
 * 1 to 255 printable ASCII characters without spaces. A bug in the calling code: fix it, never retry.
 * Catch this class, not every `TypeError`: `fetch` reports a lost connection as a `TypeError` too,
 * and that one may follow a placed order, so it is retried with the same key.
 */
export class EldraIdempotencyKeyError extends TypeError {
  override name = 'EldraIdempotencyKeyError';
}

const idempotencyKeyPattern = /^[\x21-\x7e]{1,255}$/;

function checkIdempotencyKey(key: unknown): string {
  if (typeof key !== 'string' || !idempotencyKeyPattern.test(key)) {
    throw new EldraIdempotencyKeyError(
      'salesOrders.create needs an idempotency key of 1 to 255 printable ASCII characters'
    );
  }
  return key;
}

/** An `EldraHttpError` whose `errorId` is `Id`, with that refusal's `errors` typed. */
export type EldraHttpErrorWith<Id extends EldraErrorId> = EldraHttpError & {
  readonly errorId: Id;
  readonly errors:
    | (Id extends keyof EldraProblemErrors
        ? Readonly<Partial<EldraProblemErrors[Id]>>
        : Readonly<Record<string, unknown>>)
    | undefined;
};

/**
 * Narrows an unknown error to an `EldraHttpError` with the given `errorId`. For an id in
 * `EldraProblemErrors` its `errors` is typed (each field optional: it is as the gateway sent it).
 */
export function isEldraError<Id extends EldraErrorId>(
  error: unknown,
  errorId: Id
): error is EldraHttpErrorWith<Id> {
  return error instanceof EldraHttpError && error.errorId === errorId;
}

/** One field of an RFC 9457 problem body, when the body is an object that carries it as a string. */
function problemString(body: unknown, key: 'code' | 'errorId'): string | undefined {
  if (body && typeof body === 'object' && key in body) {
    const value = (body as Record<string, unknown>)[key];
    return typeof value === 'string' ? value : undefined;
  }
  return undefined;
}

/** The problem's `errors` member, when the body is an object that carries it as a plain object. */
function problemErrors(body: unknown): Readonly<Record<string, unknown>> | undefined {
  if (body && typeof body === 'object' && 'errors' in body) {
    const value = (body as Record<string, unknown>).errors;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  }
  return undefined;
}

/** The lines a refused `cart.addItems` names, each with its reason; `[]` for any other error. */
export function cartItemRefusals(error: unknown): EldraCartItemRefusal[] {
  if (!(error instanceof EldraHttpError) || error.errorId !== 'CART_ITEMS_NOT_ADDED') return [];
  const items = error.errors?.items;
  return Array.isArray(items)
    ? (items as Array<Partial<EldraCartItemRefusal> | null>).filter(
        (item): item is EldraCartItemRefusal =>
          typeof item?.index === 'number' && typeof item.errorId === 'string'
      )
    : [];
}

/**
 * Whether the cart answered to an apply holds the code: in `discountCodes` (contract 6.9.0, any
 * case), else, from an older gateway that answers only `discountCode`, when that is the code.
 */
function cartHoldsDiscountCode(cart: unknown, code: string): boolean {
  const wanted = code.toUpperCase();
  const record = (cart ?? {}) as {
    discountCodes?: unknown;
    discountCode?: unknown;
  };
  const same = (value: unknown) =>
    typeof value === 'string' && value.trim().toUpperCase() === wanted;
  if (Array.isArray(record.discountCodes)) {
    return record.discountCodes.some(
      (entry) => !!entry && typeof entry === 'object' && same((entry as { code?: unknown }).code)
    );
  }
  return same(record.discountCode);
}

export function initEldraClient(options: EldraClientOptions): EldraClient {
  defaultClient = createEldraClient(options);
  return defaultClient;
}

export function getEldraClient(): EldraClient {
  if (!defaultClient) {
    throw new Error('Eldra client has not been initialized. Call initEldraClient() first.');
  }
  return defaultClient;
}

export function createEldraClient(options: EldraClientOptions): EldraClient {
  const httpClient = options.httpClient ?? createFetchHttpClient(options.fetch, options.retry);

  const cartTokens =
    options.cartAccessTokens === false
      ? null
      : (options.cartAccessTokens ?? createCartAccessTokens());

  // A call that names a cart carries the cart's access token, when this browser holds it.
  const request = <T = unknown>(requestOptions: InternalRequestOptions) => {
    const cartId = cartIdOfRequest(requestOptions);
    const token = cartId ? cartTokens?.read(cartId) : null;
    let httpRequest: EldraHttpRequest;
    try {
      httpRequest = createHttpRequest(
        options,
        token
          ? {
              ...requestOptions,
              headers: mergeHeaders(requestOptions.headers, { 'X-Cart-Token': token }),
            }
          : requestOptions
      );
    } catch (error: unknown) {
      return Promise.reject(error);
    }
    return httpClient<T>(httpRequest);
  };

  /** Keeps the token a new cart was answered with; the cart is handed on as it came. */
  const rememberCartToken = <T>(cart: T): T => {
    const { id, accessToken } = (cart ?? {}) as { id?: string; accessToken?: string };
    if (id && accessToken) cartTokens?.remember(id, accessToken);
    return cart;
  };

  /** A cart add with the landing the shopper came from, unless the caller names its own. */
  const withAttribution = <Input extends object>(input: Input): Input => {
    const attribution =
      options.campaignAttribution === false || 'attribution' in input
        ? null
        : readCampaignAttribution(options.campaignAttribution);
    return attribution === null ? input : { ...input, attribution };
  };

  const getOrganization = (
    organizationOptions?: EldraOrganizationOptions,
    context?: EldraRequestContext
  ) => {
    const orgId = resolveRequestOrgId(options, organizationOptions, context);

    return request<EldraOrganizationDetails>({
      ...context,
      orgId,
      path: `/organization/v1/${encodeURIComponent(orgId)}`,
    });
  };

  /**
   * The platform's own public read, cached for the life of the client: one in-flight promise serves
   * every caller, so two `checkout.url()` calls in the same session make one request. A *failed*
   * read is not remembered — the cache entry is dropped so the next call tries again rather than
   * leaving a storefront with no checkout until it is reloaded.
   *
   * Two deliberate details. The request carries **no organisation header**: the gateway made this
   * route org-independent on purpose, and `X-Org-Id` would put a public read behind the
   * origin-to-organisation binding every org-scoped read goes through — a storefront reading it
   * from a browser origin that is not registered would be refused. And the shared read carries **no
   * caller's signal**: one caller abandoning its wait must not cancel the read every other caller
   * is sharing, so a signal aborts only the waiting (`withAbort`), never the request.
   */
  let platformConfig: Promise<EldraPlatformConfig> | undefined;
  const readPlatformConfig = (
    readOptions?: EldraPlatformReadOptions
  ): Promise<EldraPlatformConfig> => {
    platformConfig ??= request<unknown>({
      path: '/platform/v1/config',
      orgScoped: false,
    })
      .then(toPlatformConfig)
      .catch((error: unknown) => {
        platformConfig = undefined;
        throw error;
      });
    return withAbort(platformConfig, readOptions?.signal);
  };

  /**
   * Where this organisation's shoppers check out (`GET /order/v1/checkout/address`, web contract
   * 6.38.0): the shop's own checkout domain when the site has one, else the platform's hosted
   * checkout. Read once per organisation for the life of the client, like the platform config.
   *
   * Unlike that read it is organisation-scoped, and a browser's `Origin` tells the gateway which of
   * the organisation's sites is asking; a client with a `siteId` names it. A gateway that predates
   * the route answers 404, 405 or 422, which is remembered as "no answer" so an older gateway costs
   * one request and not one per hand-off. Any other failure is not remembered. Either way the
   * caller falls back to the platform config, so a hand-off never fails because of this read.
   */
  const checkoutAddresses = new Map<string, Promise<EldraCheckoutAddress | null>>();
  const readCheckoutAddress = (
    orgId: string,
    readOptions?: EldraPlatformReadOptions
  ): Promise<EldraCheckoutAddress | null> => {
    let pending = checkoutAddresses.get(orgId);
    if (!pending) {
      const siteId = resolveSiteId(options);
      pending = request<unknown>({
        path: '/order/v1/checkout/address',
        orgId,
        ...(siteId ? { query: { siteId } } : {}),
      })
        .then(toCheckoutAddress)
        .catch((error: unknown) => {
          const routeMissing =
            error instanceof EldraHttpError && [404, 405, 422].includes(error.status);
          if (!routeMissing) checkoutAddresses.delete(orgId);
          return null;
        });
      checkoutAddresses.set(orgId, pending);
    }
    return withAbort(pending, readOptions?.signal);
  };

  const getOrganizationFeatureMap = async (
    organizationOptions?: EldraOrganizationOptions,
    context?: EldraRequestContext
  ) => {
    const organization = await getOrganization(organizationOptions, context);

    return mapOrganizationFeatures(organization.features ?? []);
  };

  return {
    request,
    cms: {
      list: <Response = unknown>(
        schemaApiId: string,
        listOptions?: EldraCmsListOptions,
        context?: EldraRequestContext
      ) =>
        request<Response>({
          ...context,
          path: `/cms/v1/schema/${encodeURIComponent(schemaApiId)}/entry`,
          query: listOptions,
        }),
      get: <Response = unknown>(
        schemaApiId: string,
        entryId: string,
        getOptions?: EldraCmsGetOptions,
        context?: EldraRequestContext
      ) =>
        request<Response>({
          ...context,
          path: `/cms/v1/schema/${encodeURIComponent(schemaApiId)}/entry/${encodeURIComponent(entryId)}`,
          query: getOptions,
        }),
      getEntryByUniqueField: <Response = unknown>(
        schemaApiId: string,
        fieldId: string,
        entryIdentifier: string,
        getOptions?: EldraCmsGetEntryByUniqueFieldOptions,
        context?: EldraRequestContext
      ) =>
        request<Response>({
          ...context,
          path:
            `/cms/v1/schema/${encodeURIComponent(schemaApiId)}/entry/unique/` +
            `${encodeURIComponent(fieldId)}/${encodeURIComponent(entryIdentifier)}`,
          query: getOptions,
        }),
      resolveEntryList: <Response = never, List extends EldraCmsEntryList = EldraCmsEntryList>(
        entryList: List,
        resolveOptions?: EldraCmsResolveEntryListOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCmsResolveEntryListResponse<Response, List>>({
          ...context,
          method: 'POST',
          path: '/cms/v1/entry-list/resolve',
          query: resolveEntryListQuery(resolveOptions),
          body: resolveEntryListBody(entryList),
        }),
    },
    features: {
      getOrganization,
      list: async (
        organizationOptions?: EldraOrganizationOptions,
        context?: EldraRequestContext
      ) => {
        const organization = await getOrganization(organizationOptions, context);

        return organization.features ?? [];
      },
      isEnabled: async (
        feature: EldraFeature,
        organizationOptions?: EldraOrganizationOptions,
        context?: EldraRequestContext
      ) => {
        const features = await getOrganizationFeatureMap(organizationOptions, context);

        return features[feature] === true;
      },
      getCapabilities: async (
        organizationOptions?: EldraOrganizationOptions,
        context?: EldraRequestContext
      ): Promise<EldraFeatureCapabilities> => {
        const features = await getOrganizationFeatureMap(organizationOptions, context);
        const cms = features.CMS === true;
        const ecommerce = features.ECOMMERCE === true;

        return {
          cms,
          catalog: ecommerce,
          products: ecommerce,
          ecommerce,
          features,
        };
      },
      getCommerce: async (
        organizationOptions?: EldraOrganizationOptions,
        context?: EldraRequestContext
      ) => {
        const organization = await getOrganization(organizationOptions, context);

        // Absent on a store that has not configured commerce — reported as `null` rather than
        // filled in with a default, so a storefront can render a price honestly (a number, no
        // symbol) instead of showing one currency's amounts under another's sign.
        return organization.commerce ?? null;
      },
      getLocales: async (
        organizationOptions?: EldraOrganizationOptions,
        context?: EldraRequestContext
      ) => {
        const organization = await getOrganization(organizationOptions, context);

        // Absent on an organisation that has configured none — reported as `null` rather than
        // guessed, so a consumer behaves exactly as it did before locales existed instead of
        // routing visitors to prefixes no content answers.
        return toOrganizationLocales(organization.locales);
      },
      getRegion: async (
        organizationOptions?: EldraOrganizationOptions,
        context?: EldraRequestContext
      ) => {
        const organization = await getOrganization(organizationOptions, context);

        // Absent on a gateway older than the region read — reported as `null`, so a consumer keeps
        // formatting in its own locale rather than one nobody chose.
        return toOrganizationRegion(organization.region);
      },
      getLocations: async (
        organizationOptions?: EldraOrganizationOptions,
        context?: EldraRequestContext
      ) => {
        const orgId = resolveRequestOrgId(options, organizationOptions, context);
        const answer = await request<{ locations?: EldraLocation[] | null } | null>({
          ...context,
          orgId,
          path: `/organization/v1/${encodeURIComponent(orgId)}/locations`,
        });
        return answer?.locations ?? [];
      },
      getStoreAmounts: async (context?: EldraRequestContext) =>
        storeAmountsFromDelivery(
          await request<unknown>({
            ...context,
            path: '/delivery/v1/provider-account',
          })
        ),
    },
    catalog: {
      /**
       * Lists products. Pass `customerHeaders(token, customerId)` as `context.headers` to get a
       * signed-in business customer's prices (`listPrice` is the list price). Server-side only;
       * never cache the result. See docs/customer-prices.md.
       */
      listProducts: <Response = EldraProductList>(
        listOptions?: EldraCatalogListProductsOptions,
        context?: EldraRequestContext
      ) =>
        request<Response>({
          ...context,
          path: '/catalog/v1/products/list',
          query: listOptions,
        }),
      /**
       * Reads one product. Pass `customerHeaders(token, customerId)` as `context.headers` to get a
       * signed-in business customer's prices (`listPrice` is the list price). Server-side only;
       * never cache the result. See docs/customer-prices.md.
       */
      getProduct: <Response = EldraProductDetails>(
        productId: string,
        getOptions?: EldraCatalogGetProductOptions,
        context?: EldraRequestContext
      ) =>
        request<Response>({
          ...context,
          path: `/catalog/v1/products/${encodeURIComponent(productId)}`,
          query: getOptions,
        }),
      listCategories: async (localeOptions?: EldraLocaleOptions, context?: EldraRequestContext) =>
        (await request<EldraCategory[] | null>({
          ...context,
          path: '/catalog/v1/categories',
          query: localeOptions,
        })) ?? [],
      listCollections: (listOptions?: EldraCollectionListOptions, context?: EldraRequestContext) =>
        request<EldraCollectionList>({
          ...context,
          path: '/catalog/v1/collections',
          query: listOptions,
        }),
      getCollection: (
        slug: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCollection>({
          ...context,
          path: `/catalog/v1/collections/${encodeURIComponent(slug)}`,
          query: localeOptions,
        }),
      /**
       * Lists a collection's products. Pass `customerHeaders(token, customerId)` as `context.headers` to get a
       * signed-in business customer's prices (`listPrice` is the list price). Server-side only;
       * never cache the result. See docs/customer-prices.md.
       */
      listCollectionProducts: (
        slug: string,
        listOptions?: EldraCollectionProductsOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraProductList>({
          ...context,
          path: `/catalog/v1/collections/${encodeURIComponent(slug)}/products`,
          query: listOptions,
        }),
      listFilterFields: async (localeOptions?: EldraLocaleOptions, context?: EldraRequestContext) =>
        (
          await request<{ data?: EldraFilterField[] | null } | null>({
            ...context,
            path: '/catalog/v1/filter-fields',
            query: localeOptions,
          })
        )?.data ?? [],
      listBrands: async (localeOptions?: EldraLocaleOptions, context?: EldraRequestContext) =>
        (await request<EldraBrand[] | null>({
          ...context,
          path: '/catalog/v1/brands',
          query: localeOptions,
        })) ?? [],
      getBrand: (slug: string, localeOptions?: EldraLocaleOptions, context?: EldraRequestContext) =>
        request<EldraBrand>({
          ...context,
          path: `/catalog/v1/brands/${encodeURIComponent(slug)}`,
          query: localeOptions,
        }),
      /**
       * Finds the kinds named in `types`, products alone without it. Search results carry list
       * prices, never customer prices.
       */
      search: (query: string, searchOptions?: EldraSearchOptions, context?: EldraRequestContext) =>
        request<EldraSearchResponse>({
          ...context,
          path: '/search/v1',
          query: { ...searchOptions, q: query },
        }),
    },
    cart: {
      /**
       * Adds a line. A signed-in token in `context.headers` binds the cart to that customer and
       * prices its lines for them. Errors: 409 CART_CUSTOMER_MISMATCH, CART_SIGN_IN_REQUIRED;
       * 503 CART_PRICES_UNAVAILABLE. See docs/customer-prices.md.
       */
      addItem: (input: EldraAddCartItemInput, context?: EldraRequestContext) =>
        request<EldraCart>({
          ...context,
          method: 'POST',
          path: '/shopping-cart/v1/cart/items',
          body: withAttribution(input),
        }).then(rememberCartToken),
      /**
       * Adds several lines at once, all or none. Errors as `addItem`, and 409 CART_ITEMS_NOT_ADDED
       * (`cartItemRefusals`). 404 without an errorId: a platform older than contract 6.65.0.
       */
      addItems: (input: EldraAddCartItemsInput, context?: EldraRequestContext) =>
        request<EldraCart>({
          ...context,
          method: 'POST',
          path: '/shopping-cart/v1/cart/items/batch',
          body: withAttribution(input),
        }).then(rememberCartToken),
      /**
       * Reads a cart by id. Reads stay open for a cart bound to a customer (hosted checkout).
       */
      get: (cartId: string, localeOptions?: EldraLocaleOptions, context?: EldraRequestContext) =>
        request<EldraCart>({
          ...context,
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}`,
          query: localeOptions,
        }),
      /**
       * Changes a line's quantity. A signed-in token in `context.headers` binds the cart to that customer and
       * prices its lines for them. Errors: 409 CART_CUSTOMER_MISMATCH, CART_SIGN_IN_REQUIRED;
       * 503 CART_PRICES_UNAVAILABLE. See docs/customer-prices.md.
       */
      updateItem: (
        cartId: string,
        itemId: string,
        input: { quantity: number },
        context?: EldraRequestContext
      ) =>
        request<EldraCart>({
          ...context,
          method: 'PATCH',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/items/${encodeURIComponent(itemId)}`,
          body: input,
        }),
      /**
       * Removes a line. A guest may remove a line from a bound cart; a signed-in token binds the
       * cart to that customer. Errors: 409 CART_CUSTOMER_MISMATCH; 503 CART_PRICES_UNAVAILABLE. See docs/customer-prices.md.
       */
      removeItem: (cartId: string, itemId: string, context?: EldraRequestContext) =>
        request<EldraCart>({
          ...context,
          method: 'DELETE',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/items/${encodeURIComponent(itemId)}`,
        }),
      setCurrency: (cartId: string, currency: string, context?: EldraRequestContext) =>
        request<EldraCart>({
          ...context,
          method: 'PUT',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/currency`,
          body: { currency },
        }),
      /**
       * Applies a discount code. On a cart bound to a customer this is 409
       * CART_DISCOUNT_NOT_FOR_CUSTOMER_PRICES: codes do not combine with customer prices.
       */
      applyDiscount: async (
        cartId: string,
        code: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ): Promise<EldraDiscountResult> => {
        const trimmed = code.trim();
        const cart = await request<EldraCart>({
          ...context,
          method: 'PUT',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/discount`,
          query: localeOptions,
          body: { code: trimmed },
        });
        return { cart, applied: cartHoldsDiscountCode(cart, trimmed) };
      },
      /**
       * Removes the discount code. A guest write to a bound cart is 409 CART_SIGN_IN_REQUIRED.
       */
      removeDiscount: (
        cartId: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCart>({
          ...context,
          method: 'DELETE',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/discount`,
          query: localeOptions,
        }),
      applyGiftCard: (
        cartId: string,
        code: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCart>({
          ...context,
          method: 'PUT',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/gift-card`,
          query: localeOptions,
          body: { code: code.trim() },
        }),
      applyCode: (
        cartId: string,
        code: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCartAppliedCode>({
          ...context,
          method: 'PUT',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/code`,
          query: localeOptions,
          body: { code: code.trim() },
        }),
      removeGiftCard: (
        cartId: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCart>({
          ...context,
          method: 'DELETE',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/gift-card`,
          query: localeOptions,
        }),
      removeGiftCardEntry: (
        cartId: string,
        entryId: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCart>({
          ...context,
          method: 'DELETE',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/gift-cards/${encodeURIComponent(entryId)}`,
          query: localeOptions,
        }),
      removeDiscountEntry: (
        cartId: string,
        code: string,
        localeOptions?: EldraLocaleOptions,
        context?: EldraRequestContext
      ) =>
        request<EldraCart>({
          ...context,
          method: 'DELETE',
          path: `/shopping-cart/v1/cart/${encodeURIComponent(cartId)}/discount-codes/${encodeURIComponent(code)}`,
          query: localeOptions,
        }),
    },
    orders: {
      get: (orderId: string, readOptions?: EldraOrderReadOptions, context?: EldraRequestContext) =>
        request<EldraOrder>({
          ...context,
          path: `/order/v1/${encodeURIComponent(orderId)}`,
          headers: mergeHeaders(
            context?.headers,
            readOptions?.accessToken ? { 'X-Order-Token': readOptions.accessToken } : undefined
          ),
        }),
      recover: (token: string, context?: EldraRequestContext) =>
        request<EldraRecoveredBasket>({
          ...context,
          method: 'POST',
          path: '/order/v1/recover',
          body: { token: token.trim() },
        }).then((basket) => {
          const { cartId, cartAccessToken } = (basket ?? {}) as {
            cartId?: string;
            cartAccessToken?: string;
          };
          if (cartId && cartAccessToken) cartTokens?.remember(cartId, cartAccessToken);
          return basket;
        }),
    },
    platform: {
      config: (readOptions?: EldraPlatformReadOptions) => readPlatformConfig(readOptions),
    },
    forms: {
      get: (key: string, context?: EldraRequestContext) =>
        request<EldraFormDefinition>({
          ...context,
          path: `/site/v1/forms/${encodeURIComponent(key)}`,
          // A platform answers a field type as `text` to a reader that does not say it knows it.
          query: { fieldTypes: 'date' },
        }),
      submit: async (
        key: string,
        input: EldraFormSubmitInput,
        context?: EldraRequestContext
      ): Promise<EldraFormSubmitResult> => {
        try {
          const answer = await request<unknown>({
            ...context,
            method: 'POST',
            path: `/site/v1/forms/${encodeURIComponent(key)}/submissions`,
            body: input,
          });
          const pending =
            typeof answer === 'object' && answer !== null && 'pending' in answer
              ? (answer as { pending?: unknown }).pending === true
              : false;
          return { status: 'ok', pending };
        } catch (error) {
          if (error instanceof EldraHttpError && error.status === 422) {
            return toFormInvalid(error.body);
          }
          throw error;
        }
      },
      confirm: (token: string, context?: EldraRequestContext) =>
        request<EldraFormTokenResult>({
          ...context,
          method: 'POST',
          path: '/site/v1/forms/subscriptions/confirm',
          query: { token },
        }),
      unsubscribe: (token: string, context?: EldraRequestContext) =>
        request<EldraFormTokenResult>({
          ...context,
          method: 'POST',
          path: '/site/v1/forms/subscriptions/unsubscribe',
          query: { token },
        }),
    },
    checkout: {
      url: async (handoff: EldraCheckoutUrlOptions, readOptions?: EldraPlatformReadOptions) => {
        // The platform hosts checkout; where it hosts it is the platform's answer to give, so this
        // is the only source of the base URL. One refusal either way — a storefront can do nothing
        // different about a platform that published none and a read that did not come back — but
        // not one *message*: the two have completely different fixes, and a caller that logs only
        // `error.message` (or a storefront that swallows the error, as the starter does) would
        // otherwise be told the platform is misconfigured when the gateway was simply unreachable.
        //
        // A shop may check out on a domain of its own, which only the gateway knows: that answer is
        // asked first, and it names the address form too. Without one (an older gateway, a failed
        // read, a platform answer with no URL) the platform config decides, as before.
        const cartAccessToken = cartTokens?.read(handoff.cartId) ?? null;
        const orgId = handoff.orgId ?? resolveOrgId(options);
        const address = orgId ? await readCheckoutAddress(orgId, readOptions) : null;
        if (address?.checkoutUrl) {
          return buildCheckoutUrl(
            address.checkoutUrl,
            handoff,
            options,
            cartAccessToken,
            address.ownDomain
          );
        }
        let checkoutUrl: string | null = null;
        let cause: unknown;
        try {
          checkoutUrl = (await readPlatformConfig(readOptions)).checkoutUrl;
        } catch (error: unknown) {
          cause = error;
        }
        if (!checkoutUrl) {
          throw cause === undefined
            ? new Error('The platform did not publish a checkout URL (GET /platform/v1/config).')
            : new Error(
                `Could not read the platform checkout URL (GET /platform/v1/config): ${describeCause(cause)}`,
                { cause }
              );
        }
        return buildCheckoutUrl(checkoutUrl, handoff, options, cartAccessToken);
      },
    },
    customer: {
      me: (context?: EldraRequestContext) =>
        request<EldraCustomerMe>({ ...context, path: '/customer/v1/me' }),
      locations: (context?: EldraRequestContext) =>
        request<EldraCustomerLocationList>({
          ...context,
          path: '/customer/v1/locations',
        }),
    },
    dataTypes: (listOptions?: EldraDataTypeListOptions, context?: EldraRequestContext) =>
      request<EldraDataTypeList>({
        ...context,
        path: '/customer/v1/data-types',
        query: listOptions,
      }),
    salesOrders: {
      preview: (input: EldraSalesOrderPreviewInput, context?: EldraRequestContext) =>
        request<EldraSalesOrderPreview>({
          ...context,
          method: 'POST',
          path: '/sales-order/v1/preview',
          body: input,
        }),
      create: async (
        input: EldraCreateSalesOrderInput,
        createOptions: EldraCreateSalesOrderOptions,
        context?: EldraRequestContext
      ) => {
        const idempotencyKey = checkIdempotencyKey(createOptions?.idempotencyKey);
        return request<EldraSalesOrder>({
          ...context,
          method: 'POST',
          path: '/sales-order/v1',
          headers: mergeHeaders(context?.headers, {
            'Idempotency-Key': idempotencyKey,
          }),
          body: input,
        });
      },
      list: (listOptions?: EldraSalesOrderListOptions, context?: EldraRequestContext) =>
        request<EldraSalesOrderList>({
          ...context,
          path: '/sales-order/v1',
          query: listOptions,
        }),
      get: (salesOrderId: string, context?: EldraRequestContext) =>
        request<EldraSalesOrder>({
          ...context,
          path: `/sales-order/v1/${encodeURIComponent(salesOrderId)}`,
        }),
    },
    account: {
      me: (context?: EldraRequestContext) =>
        request<EldraAccountMe>({ ...context, path: '/account/v1/me' }),
      updateMe: (input: EldraAccountProfileInput, context?: EldraRequestContext) =>
        request<EldraAccountMe>({
          ...context,
          method: 'PATCH',
          path: '/account/v1/me',
          body: input,
        }),
      deleteMe: async (context?: EldraRequestContext) => {
        await request<unknown>({ ...context, method: 'DELETE', path: '/account/v1/me' });
      },
      addresses: (context?: EldraRequestContext) =>
        request<EldraAccountAddressList>({ ...context, path: '/account/v1/addresses' }),
      createAddress: (input: EldraAccountAddressCreateInput, context?: EldraRequestContext) =>
        request<EldraAccountAddress>({
          ...context,
          method: 'POST',
          path: '/account/v1/addresses',
          body: input,
        }),
      updateAddress: (
        addressId: string,
        input: EldraAccountAddressUpdateInput,
        context?: EldraRequestContext
      ) =>
        request<EldraAccountAddress>({
          ...context,
          method: 'PATCH',
          path: `/account/v1/addresses/${encodeURIComponent(addressId)}`,
          body: input,
        }),
      deleteAddress: async (addressId: string, context?: EldraRequestContext) => {
        await request<unknown>({
          ...context,
          method: 'DELETE',
          path: `/account/v1/addresses/${encodeURIComponent(addressId)}`,
        });
      },
      cards: (context?: EldraRequestContext) =>
        request<EldraAccountCardList>({ ...context, path: '/account/v1/cards' }),
      deleteCard: async (cardId: string, context?: EldraRequestContext) => {
        await request<unknown>({
          ...context,
          method: 'DELETE',
          path: `/account/v1/cards/${encodeURIComponent(cardId)}`,
        });
      },
      orders: (listOptions?: EldraAccountOrderListOptions, context?: EldraRequestContext) =>
        request<EldraAccountOrderList>({
          ...context,
          path: '/account/v1/orders',
          query: listOptions,
        }),
      order: (orderId: string, context?: EldraRequestContext) =>
        request<EldraAccountOrder>({
          ...context,
          path: `/account/v1/orders/${encodeURIComponent(orderId)}`,
        }),
      requestPasswordMail: async (context?: EldraRequestContext) => {
        await request<unknown>({ ...context, method: 'POST', path: '/account/v1/password' });
      },
      signOutEverywhere: async (context?: EldraRequestContext) => {
        await request<unknown>({
          ...context,
          method: 'POST',
          path: '/account/v1/sign-out-everywhere',
        });
      },
      favourites: (context?: EldraRequestContext) =>
        request<EldraAccountFavouriteList>({ ...context, path: '/account/v1/favourites' }),
      addFavourite: (
        productId: string,
        input?: EldraAccountFavouriteInput,
        context?: EldraRequestContext
      ) =>
        request<EldraAccountFavourite>({
          ...context,
          method: 'PUT',
          path: `/account/v1/favourites/${encodeURIComponent(productId)}`,
          body: input,
        }),
      deleteFavourite: async (productId: string, context?: EldraRequestContext) => {
        await request<unknown>({
          ...context,
          method: 'DELETE',
          path: `/account/v1/favourites/${encodeURIComponent(productId)}`,
        });
      },
      dataEntries: (context?: EldraRequestContext) =>
        request<EldraAccountDataEntryList>({ ...context, path: '/account/v1/data' }),
      createDataEntry: (input: EldraAccountDataEntryCreateInput, context?: EldraRequestContext) =>
        request<EldraAccountDataEntry>({
          ...context,
          method: 'POST',
          path: '/account/v1/data',
          body: input,
        }),
      updateDataEntry: (
        entryId: string,
        input: EldraAccountDataEntryUpdateInput,
        context?: EldraRequestContext
      ) =>
        request<EldraAccountDataEntry>({
          ...context,
          method: 'PATCH',
          path: `/account/v1/data/${encodeURIComponent(entryId)}`,
          body: input,
        }),
      removeDataEntry: async (entryId: string, context?: EldraRequestContext) => {
        await request<unknown>({
          ...context,
          method: 'DELETE',
          path: `/account/v1/data/${encodeURIComponent(entryId)}`,
        });
      },
      dataConsentNotice: (localeOptions?: EldraLocaleOptions, context?: EldraRequestContext) =>
        request<EldraAccountDataConsentNotice>({
          ...context,
          path: '/account/v1/data/consent-notice',
          query: localeOptions,
        }),
      // The cart's token goes in the header (the path names no cart), and the account's cart comes
      // back with a new one, kept like a new cart's.
      mergeCart: (
        { cartId, cartToken, locale }: EldraAccountCartMergeOptions = {},
        context?: EldraRequestContext
      ) => {
        const token = cartToken ?? (cartId && cartTokens?.read(cartId));
        return request<EldraAccountCartMerge>({
          ...context,
          method: 'POST',
          path: '/account/v1/cart/merge',
          query: { locale },
          headers: mergeHeaders(context?.headers, token ? { 'X-Cart-Token': token } : undefined),
          body: { cartId },
        }).then((merge) => (rememberCartToken((merge as { cart?: unknown } | null)?.cart), merge));
      },
    },
    inventory: {
      availability: (
        items: EldraStockAvailabilityInput[],
        context?: EldraRequestContext,
        { includeAllLocations }: { includeAllLocations?: boolean } = {}
      ) =>
        request<EldraStockAvailability>({
          ...context,
          method: 'POST',
          path: '/inventory/v1/stock/availability',
          body: includeAllLocations === undefined ? { items } : { items, includeAllLocations },
        }),
    },
  };
}

/**
 * `{checkoutUrl}/checkout/{orgId}/{cartId}` — where a storefront sends the customer, with the
 * locale as `lang` when it has one. Internal: the base URL comes from the platform's config, which
 * only `checkout.url()` can read, so there is no public builder that takes a base of its own.
 *
 * The published base is checked rather than trusted. It ends up in a link a shopper clicks, so a
 * value that is not an absolute `http(s)` URL is refused in terms a developer can act on instead of
 * reaching the page as `TypeError: Invalid URL` — or, for a `javascript:` or `data:` base, as a
 * working link. Every trailing slash is stripped, not just the last one, so a doubled one cannot
 * leave `//checkout` in the path.
 */
function buildCheckoutUrl(
  checkoutUrl: string,
  handoff: EldraCheckoutUrlOptions,
  options: EldraClientOptions,
  cartAccessToken: string | null = null,
  ownDomain = false
): string {
  const orgId = handoff.orgId ?? resolveOrgId(options);
  if (!orgId) {
    throw new Error('Missing Web Studio organization ID.');
  }
  const base = checkoutUrl.replace(/\/+$/, '');
  // A shop's own checkout domain names the shop, so its address carries no organisation id.
  const path = ownDomain
    ? `/${encodeURIComponent(handoff.cartId)}`
    : `/checkout/${encodeURIComponent(orgId)}/${encodeURIComponent(handoff.cartId)}`;
  let url: URL;
  try {
    url = new URL(`${base}${path}`);
  } catch (cause: unknown) {
    throw unusableCheckoutUrl(checkoutUrl, cause);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw unusableCheckoutUrl(checkoutUrl);
  }
  if (handoff.locale) url.searchParams.set('lang', handoff.locale);
  // The cart's access token rides in the fragment: a browser sends a fragment to no server and puts
  // it in no Referer, and the checkout reads it and takes it out of its address bar.
  if (cartAccessToken) url.hash = `t=${encodeURIComponent(cartAccessToken)}`;
  return url.toString();
}

function unusableCheckoutUrl(checkoutUrl: string, cause?: unknown): Error {
  const message =
    `The platform published an unusable checkout URL (${JSON.stringify(checkoutUrl)}): ` +
    'it must be an absolute http(s) URL.';
  return cause === undefined ? new Error(message) : new Error(message, { cause });
}

function describeCause(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/**
 * The caller's own wait on a shared read. The read itself is not cancellable — it is one request
 * serving every caller — so an aborted signal settles this caller's promise and leaves the request
 * alone. The listener is removed either way, so a long-lived signal collects nothing.
 */
function withAbort<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (signal === undefined) return promise;
  if (signal.aborted) {
    // Still in flight for whoever else is waiting; this caller is simply not one of them any more.
    void promise.catch(() => undefined);
    return Promise.reject(abortReason(signal));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(abortReason(signal));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

function abortReason(signal: AbortSignal): unknown {
  return (
    (signal.reason as unknown) ??
    new Error('The platform config read was abandoned: the signal was aborted.')
  );
}

/**
 * The gateway answers `{ checkoutUrl: string | null }`. Anything else — a blank string, a missing
 * key, a body that is not an object at all — is read as "no checkout published" rather than handed
 * on as a URL, since the value goes straight into a link a shopper clicks.
 */
function toPlatformConfig(body: unknown): EldraPlatformConfig {
  const value = (body as { checkoutUrl?: unknown } | null | undefined)?.checkoutUrl;
  const checkoutUrl = typeof value === 'string' ? value.trim() : '';
  return { checkoutUrl: checkoutUrl === '' ? null : checkoutUrl };
}

/** The gateway's checkout address, or null when the body carries no usable URL. */
function toCheckoutAddress(body: unknown): EldraCheckoutAddress | null {
  const answer = body as { checkoutUrl?: unknown; ownDomain?: unknown } | null | undefined;
  const checkoutUrl = typeof answer?.checkoutUrl === 'string' ? answer.checkoutUrl.trim() : '';
  if (checkoutUrl === '') return null;
  return { checkoutUrl, ownDomain: answer?.ownDomain === true };
}

function resolveRequestOrgId(
  clientOptions: EldraClientOptions,
  organizationOptions: EldraOrganizationOptions | undefined,
  context: EldraRequestContext | undefined
): string {
  const orgId = organizationOptions?.orgId ?? context?.orgId ?? resolveOrgId(clientOptions);
  if (!orgId) {
    throw new Error('Missing Web Studio organization ID.');
  }
  return orgId;
}

/**
 * The organisation's content locales, or `null`.
 *
 * Validated rather than passed through, and the validation is deliberately strict: whoever reads
 * this decides which locale lives at which URL, so half an answer — a `default` that is not a
 * string, a `supported` array with a blank entry — would put real visitors on paths no content
 * exists at. Anything that is not a whole, usable record reads the same as "none configured".
 *
 * `default` is normalised to the front of `supported` (the gateway documents it there, and a
 * consumer that trusted the order would otherwise prefix the default locale), and duplicates are
 * collapsed while the remaining order is kept.
 */
function toOrganizationLocales(
  value: EldraOrganizationLocales | null | undefined
): EldraOrganizationLocales | null {
  if (value === null || typeof value !== 'object') return null;
  const defaultLocale = typeof value.default === 'string' ? value.default.trim() : '';
  if (defaultLocale === '') return null;
  if (!Array.isArray(value.supported)) return null;
  const supported = [defaultLocale];
  for (const entry of value.supported) {
    if (typeof entry !== 'string') return null;
    const locale = entry.trim();
    if (locale === '') return null;
    if (!supported.includes(locale)) supported.push(locale);
  }
  return { default: defaultLocale, supported };
}

/**
 * The organisation's regional format, validated. Every field ends up in an `Intl` constructor on
 * every price and date a storefront prints, and `Intl` throws a `RangeError` on a malformed tag or
 * an unknown zone — so a record with any unusable field reads as "none published" (`null`) and the
 * consumer falls back to its own locale, instead of a storefront that cannot render a price.
 */
function toOrganizationRegion(value: unknown): EldraOrganizationRegion | null {
  if (value === null || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const formatLocale = canonicalLocale(record.formatLocale);
  if (formatLocale === null) return null;
  const timeZone = knownTimeZone(record.timeZone);
  if (timeZone === null) return null;
  const rawCountry = record.countryCode ?? '';
  if (typeof rawCountry !== 'string') return null;
  const countryCode = rawCountry.trim().toUpperCase();
  if (countryCode !== '' && !/^[A-Z]{2}$/.test(countryCode)) return null;
  return { countryCode, formatLocale, timeZone };
}

function canonicalLocale(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  try {
    return Intl.getCanonicalLocales(value.trim())[0] ?? null;
  } catch {
    return null;
  }
}

function knownTimeZone(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const timeZone = value.trim();
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    return null;
  }
}

function mapOrganizationFeatures(
  features: EldraOrganizationFeature[]
): Partial<Record<EldraFeature, boolean>> {
  const mapped: Partial<Record<EldraFeature, boolean>> = {};
  for (const row of features) {
    if (row.feature === 'CMS' || row.feature === 'ECOMMERCE') {
      mapped[row.feature] = row.enabled;
    }
  }
  return mapped;
}

function resolveEntryListQuery(options: EldraCmsResolveEntryListOptions | undefined): object {
  return {
    locale: options?.locale,
    page: options?.page,
    pageSize: options?.pageSize,
    limit: options?.limit,
    depth: options?.depth,
    deep: options?.deep,
  };
}

function resolveEntryListBody(entryList: EldraCmsEntryList): object {
  return {
    schemas: entryList.schemas,
    filters: entryList.filters,
    displayAs: entryList.displayAs,
    orderBy: entryList.orderBy,
    pageSize: entryList.pageSize,
  };
}

/**
 * A `422` body, narrowed to the field-keyed shape. Anything that is not a string array under a key
 * is dropped rather than guessed at, so a malformed body still reads as "invalid" with no messages
 * (the caller shows its own generic line) instead of throwing a TypeError at the visitor.
 */
function toFormInvalid(body: unknown): Extract<EldraFormSubmitResult, { status: 'invalid' }> {
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const strings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
  const errors: Record<string, string[]> = {};
  const rawErrors = record.errors;
  if (typeof rawErrors === 'object' && rawErrors !== null && !Array.isArray(rawErrors)) {
    for (const [field, messages] of Object.entries(rawErrors)) {
      const list = strings(messages);
      if (list.length > 0) errors[field] = list;
    }
  }
  return { status: 'invalid', errors, form: strings(record.form) };
}

/**
 * What this module may ask of a request beyond the public `EldraRequestOptions`. `orgScoped: false`
 * is the one addition and exists for one route: the gateway's `/platform/v1/config` is
 * org-independent by design, and a read that carried `X-Org-Id` would be bound to the
 * organisation's registered origins like any org-scoped read — a 403 where the gateway promises a
 * 200. It stays internal because no consumer has a public route that needs it.
 */
type InternalRequestOptions = EldraRequestOptions & { orgScoped?: boolean };

const CART_PATH = /^\/shopping-cart\/v1\/cart\/([^/]+)/;

/**
 * The cart a request names: the one in a cart route's path, or the one `cart.addItem` adds to. A
 * call that creates a cart names none.
 */
function cartIdOfRequest(requestOptions: InternalRequestOptions): string | null {
  const segment = CART_PATH.exec(requestOptions.path)?.[1];
  if (!segment) return null;
  if (segment !== 'items') {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  }
  const cartId = (requestOptions.body as { cartId?: unknown } | undefined)?.cartId;
  return typeof cartId === 'string' && cartId ? cartId : null;
}

function createHttpRequest(
  clientOptions: EldraClientOptions,
  requestOptions: InternalRequestOptions
): EldraHttpRequest {
  const method = requestOptions.method ?? (requestOptions.body === undefined ? 'GET' : 'POST');
  const headers = mergeHeaders(resolveRuntimeValue(clientOptions.headers), requestOptions.headers);
  const orgId =
    requestOptions.orgScoped === false
      ? undefined
      : (requestOptions.orgId ?? resolveOrgId(clientOptions));
  if (orgId) {
    headers.set('X-Org-Id', orgId);
  }
  const previewToken = resolveRuntimeValue(clientOptions.previewToken);
  if (previewToken) {
    headers.set('X-Preview-Token', previewToken);
  }
  const buildToken = resolveRuntimeValue(clientOptions.buildToken);
  if (buildToken) {
    headers.set('X-Eldra-Build-Token', buildToken);
  }

  let body: BodyInit | undefined;
  if (requestOptions.body !== undefined) {
    headers.set('Content-Type', headers.get('Content-Type') ?? 'application/json');
    body = isRawBody(requestOptions.body)
      ? requestOptions.body
      : JSON.stringify(requestOptions.body);
  }

  return {
    url: buildUrl(
      resolveApiBaseUrl(clientOptions),
      requestOptions.path,
      withSiteId(clientOptions, method, requestOptions)
    ),
    method,
    headers,
    body,
    signal: requestOptions.signal,
  };
}

/**
 * The request's query with the client's `siteId` added, on a route that takes it and only when the
 * query names none itself. Unchanged (the same object) otherwise, so a client without a site sends
 * exactly what it always has.
 */
function withSiteId(
  clientOptions: EldraClientOptions,
  method: string,
  requestOptions: InternalRequestOptions
): object | undefined {
  const query = requestOptions.query;
  const own = (query as { siteId?: unknown } | undefined)?.siteId;
  if (own !== undefined && own !== null && own !== '') return query;
  if (!isSiteScopedRoute(method, requestOptions.path)) return query;
  const siteId = resolveSiteId(clientOptions);
  if (!siteId) return query;
  return { ...query, siteId };
}

function createFetchHttpClient(
  fetchImpl: typeof fetch | undefined,
  retry: EldraRetryOptions | undefined
): EldraHttpClient {
  const retryPolicy = resolveRetryPolicy(retry);
  return async <T = unknown>(request: EldraHttpRequest) => {
    const resolvedFetch = fetchImpl ?? globalThis.fetch;
    if (!resolvedFetch) {
      throw new Error(
        'No fetch implementation is available. Pass fetch or httpClient to createEldraClient().'
      );
    }

    // Every request this client makes without a consumer-supplied transport
    // passes through here, which is why the retry lives here and nowhere else:
    // a rate limit met halfway through a static build is waited out once, for
    // every caller, rather than fought by each of them.
    const response = await fetchWithRetry(
      resolvedFetch,
      request.url,
      {
        method: request.method,
        headers: request.headers,
        body: request.body,
        signal: request.signal,
      },
      retryPolicy
    );
    const body = await readResponseBody(response);
    if (!response.ok) {
      throw new EldraHttpError(response, body);
    }
    return body as T;
  };
}

function readResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return Promise.resolve(undefined);
  }
  const contentType = response.headers.get('Content-Type') ?? '';
  if (
    contentType.includes('application/json') ||
    contentType.includes('application/problem+json')
  ) {
    return response.json();
  }
  return response.text();
}

export function resolveApiBaseUrl(options: EldraClientOptions): string {
  return (
    resolveRuntimeValue(options.apiBaseUrl) ??
    readFirstEnvValue(resolveRuntimeValue(options.env), apiBaseUrlEnvKeys) ??
    DEFAULT_ELDRA_API_BASE_URL
  );
}

export function resolveOrgId(options: EldraClientOptions): string | undefined {
  return (
    resolveRuntimeValue(options.orgId) ??
    readFirstEnvValue(resolveRuntimeValue(options.env), orgIdEnvKeys)
  );
}

export function resolveSiteId(options: EldraClientOptions): string | undefined {
  const value =
    resolveRuntimeValue(options.siteId) ??
    readFirstEnvValue(resolveRuntimeValue(options.env), siteIdEnvKeys);
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function readFirstEnvValue(
  env: RuntimeEnv | undefined,
  keys: readonly string[]
): string | undefined {
  for (const key of keys) {
    const value = env?.[key];
    if (typeof value === 'string' && value.trim() !== '') {
      return value;
    }
  }
  return undefined;
}

function resolveRuntimeValue<T>(value: RuntimeValue<T>): T | undefined {
  return typeof value === 'function' ? (value as () => T | undefined)() : value;
}

function mergeHeaders(...sources: Array<HeadersInit | undefined>): Headers {
  const headers = new Headers();
  for (const source of sources) {
    if (!source) {
      continue;
    }
    new Headers(source).forEach((value, key) => headers.set(key, value));
  }
  return headers;
}

function buildUrl(apiBaseUrl: string, path: string, query: object | undefined): string {
  const url = new URL(
    `${apiBaseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`,
    pageOrigin(apiBaseUrl)
  );
  for (const [key, value] of Object.entries(query ?? {})) {
    appendQueryValue(url.searchParams, key, value);
  }
  return url.toString();
}

/**
 * The page's own origin, for a base that is a path (`/_eldra/api`, the same-origin API a site served
 * by Eldra's site router has). An absolute base needs none. A path outside a browser has nothing to
 * resolve against, and is refused in words a developer can act on rather than as `Invalid URL`.
 */
function pageOrigin(apiBaseUrl: string): string | undefined {
  if (!apiBaseUrl.startsWith('/')) return undefined;
  const origin = (globalThis as { location?: { origin?: unknown } }).location?.origin;
  if (typeof origin === 'string' && origin !== 'null' && origin !== '') return origin;
  throw new Error(
    `The API base ${JSON.stringify(apiBaseUrl)} is a path, which only a page in a browser can resolve. Give an absolute URL outside a browser.`
  );
}

function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === 'string' ||
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    body instanceof ArrayBuffer
  );
}
