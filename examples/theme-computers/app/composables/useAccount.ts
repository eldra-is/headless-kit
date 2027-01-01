import { computed, onMounted, ref, type ComputedRef, type Ref } from 'vue';
import { safeReturnTo } from '@eldrajs/sdk';
import { useStorefront } from './useStorefront';
import type { AccountSession, StorefrontAccount } from '../storefront/account';

/**
 * Where an account block stands: `loading` until mounted and the session has answered (the
 * prerendered file and the browser's first render are both `loading`, so they match), then
 * `unavailable` (no sign-in on this host, or none on this shop: the session route answers 404),
 * `failed` (the session read failed), `signed-out` or
 * `signed-in`.
 */
export type AccountPhase = 'loading' | 'unavailable' | 'failed' | 'signed-out' | 'signed-in';

export interface UseAccount {
  account: StorefrontAccount;
  phase: ComputedRef<AccountPhase>;
  session: Readonly<Ref<AccountSession | null>>;
  /** The page a sign-in should come back to: the current one, query included. */
  returnTo: ComputedRef<string>;
  /** Reads the session again, for a "Try again". */
  retry: () => Promise<void>;
  /** False on the server and in the browser's first render, which must match the prerendered file. */
  mounted: Readonly<Ref<boolean>>;
}

/** The session behind every account block, read once per page after mount. */
export function useAccount(): UseAccount {
  const storefront = useStorefront();
  const account = storefront.account;
  const mounted = ref(false);
  const failed = ref(false);
  const location = ref('');

  async function read(): Promise<void> {
    failed.value = false;
    const answer = await account.loadSession();
    if (answer === null && account.available && !account.signInUnavailable.value)
      failed.value = true;
  }

  onMounted(() => {
    mounted.value = true;
    location.value = `${window.location.pathname}${window.location.search}`;
    if (account.available) void read();
  });

  const phase = computed<AccountPhase>(() => {
    if (!mounted.value) return 'loading';
    if (!account.available || account.signInUnavailable.value) return 'unavailable';
    const session = account.session.value;
    if (session === null) return failed.value ? 'failed' : 'loading';
    return session.signedIn ? 'signed-in' : 'signed-out';
  });

  const returnTo = computed(() => safeReturnTo(location.value || storefront.route.path || '/'));

  return { account, phase, session: account.session, returnTo, retry: read, mounted };
}

/** The first value of a query key, from the route's own bag (`StorefrontRoute.filters`). */
export function useQueryValue(key: string): ComputedRef<string | null> {
  const storefront = useStorefront();
  return computed(() => storefront.route.filters[key]?.[0] ?? null);
}
