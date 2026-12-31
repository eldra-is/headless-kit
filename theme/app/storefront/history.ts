import { computed, ref, type Ref } from 'vue';
import type {
  HistoryStore,
  WishlistAccount,
  WishlistEntry,
  WishlistNotice,
  WishlistStore,
} from './types';

const RECENTLY_VIEWED_KEY = 'eldra.storefront.recentlyViewed';
const WISHLIST_KEY = 'eldra.storefront.wishlist';
const DISMISSED_ANNOUNCEMENTS_KEY = 'eldra.storefront.dismissedAnnouncements';
const MAX_RECENTLY_VIEWED = 12;

/**
 * `localStorage` may be absent (SSR, a unit test running under `environment: 'node'`), disabled
 * (a locked-down browser setting), or full — every read and write here degrades to empty/no-op
 * instead of throwing, the same defensive shape `@eldrajs/sdk`'s own `createCartSession` uses.
 */
function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readStringList(key: string): string[] {
  try {
    const raw = safeStorage()?.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeStringList(key: string, value: string[]): void {
  try {
    safeStorage()?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable, full, or throwing — the in-memory ref this call already updated is the
    // only state that survives for the rest of this session.
  }
}

/**
 * A short, stable, non-cryptographic hash — just enough to key a dismissal by an announcement's
 * text without storing the whole (possibly long, localized) string as the storage key itself, and
 * without a hashing dependency for something this small.
 */
export function hashMessage(message: string): string {
  let hash = 0;
  for (let index = 0; index < message.length; index += 1) {
    hash = (hash * 31 + message.charCodeAt(index)) | 0;
  }
  return (hash >>> 0).toString(36);
}

/**
 * Recently-viewed products (`product-detail` records, `product-carousel`'s `recently-viewed`
 * variant reads) and dismissed announcement bars — both `localStorage`-backed, both theme state
 * the SDK has no concept of.
 */
export function createHistoryStore(
  options: { initialRecentlyViewed?: string[] } = {}
): HistoryStore {
  const recentlyViewed = ref<string[]>(
    options.initialRecentlyViewed ?? readStringList(RECENTLY_VIEWED_KEY)
  ) as Ref<string[]>;
  const dismissed = ref<string[]>(readStringList(DISMISSED_ANNOUNCEMENTS_KEY)) as Ref<string[]>;

  return {
    recentlyViewed,
    recordView(handle) {
      const next = [
        handle,
        ...recentlyViewed.value.filter((existing) => existing !== handle),
      ].slice(0, MAX_RECENTLY_VIEWED);
      recentlyViewed.value = next;
      writeStringList(RECENTLY_VIEWED_KEY, next);
    },
    clearViews() {
      recentlyViewed.value = [];
      writeStringList(RECENTLY_VIEWED_KEY, []);
    },
    isAnnouncementDismissed(message) {
      return dismissed.value.includes(hashMessage(message));
    },
    dismissAnnouncement(message) {
      const hash = hashMessage(message);
      if (dismissed.value.includes(hash)) return;
      const next = [...dismissed.value, hash];
      dismissed.value = next;
      writeStringList(DISMISSED_ANNOUNCEMENTS_KEY, next);
    },
  };
}

/**
 * The one `storage` listener, and every hydrated store's re-read behind it. Module level because
 * the number of *stores* on a page is not something this file controls (see `createWishlistStore`'s
 * own cross-tab note below) while the number of listeners it needs is exactly one.
 */
const wishlistStorageReaders = new Set<() => void>();
let wishlistStorageListener: ((event: StorageEvent) => void) | null = null;

function subscribeToWishlistStorage(reread: () => void): () => void {
  wishlistStorageReaders.add(reread);
  // `typeof window` rather than a truthiness check: on the server the identifier does not exist at
  // all, and reading an undeclared one throws.
  if (wishlistStorageListener === null && typeof window !== 'undefined') {
    wishlistStorageListener = (event: StorageEvent) => {
      // `key === null` is the whole store being cleared, which includes this key.
      if (event.key !== null && event.key !== WISHLIST_KEY) return;
      for (const run of [...wishlistStorageReaders]) run();
    };
    window.addEventListener('storage', wishlistStorageListener);
  }
  return () => {
    wishlistStorageReaders.delete(reread);
    if (wishlistStorageReaders.size > 0 || wishlistStorageListener === null) return;
    window.removeEventListener('storage', wishlistStorageListener);
    wishlistStorageListener = null;
  };
}

/**
 * The wishlist: the product handles a shopper saved for later, kept in their own browser while they
 * are signed out and on their account's favourites while they are signed in.
 *
 * **Signed in, the account's.** `signIn()` (called by `./accountSync.ts` once the session says so)
 * adds the browser's list to the account, oldest first so the newest stays newest, stopping at the
 * account's limit, then forgets what it handled and shows the account's favourites. Every save and
 * removal after that goes to the account, the list on screen first and undone when the account
 * refuses (`notice`). Handles stay what the store shows, so no surface changes: the account keeps
 * product ids, and `WishlistAccount` turns one into the other. `signOut()` goes back to the
 * browser's own list; the account's favourites are not copied into a browser someone else may use.
 *
 * **Signed out, local.** The list is `localStorage` under `eldra.storefront.wishlist` — the same
 * namespace and the same bare JSON array `createHistoryStore` above persists `recentlyViewed` with,
 * and the same unversioned shape `@eldrajs/sdk`'s `createCartSession` keeps the cart id in. Nothing
 * here is wrapped in a `{ version, data }` envelope because neither of those is: the value is a
 * list of strings, every element that is not a string is dropped on read (`readStringList`), and a
 * stored value this code cannot make sense of degrades to an empty list rather than to an error. A
 * migration, if the shape ever grows, is a new key — which is also how `recentlyViewed` would do it.
 *
 * **Handles, not ids.** A saved product is addressed by its storefront handle, which is what the
 * catalogue's own `filter=slug:in:…` read takes (`StorefrontCatalog.byHandles`), so the wishlist
 * page turns the whole list into one batched products read with no extra id bookkeeping — and a
 * handle is also what every surface that can save a product already has in hand.
 *
 * **`items` is empty until `hydrate()`, and that gate is load-bearing.** A shopper's saved list is
 * their own browser's state, so it is never in the HTML a build wrote: a prerendered page shows no
 * saved hearts and no header count. If the store read `localStorage` at construction instead, the
 * browser's *first* render — the one that has to equal the file it is hydrating — would already
 * know the list, disagree with that markup, and make Vue repaint rather than hydrate. So the read
 * happens in `onMounted` (`app/composables/useWishlist.ts` is the one place that calls it, and
 * every surface goes through it), which never runs on the server and runs after the first client
 * render. It is the same gate `blocks/navigation/Block.vue` puts on the cart count, for the same
 * reason. `hydrate()` is idempotent, and every mutation reads storage first (`ensureRead` below) so
 * a toggle on a surface that somehow skipped the composable cannot write an empty list over a saved
 * one.
 *
 * **Cross-tab.** A hydrated store follows the `storage` event, which fires in every *other* tab of
 * the origin, so saving something in one tab updates the header count and the wishlist page in the
 * rest. There is **one listener for the whole page** rather than one per store
 * (`subscribeToWishlistStorage` below): `useStorefront()` builds a fallback demo storefront *per
 * calling component* when nothing is provided — every Storybook story and every block mount does
 * that — and a listener per store would leave one behind for each of them, keeping a dead `items`
 * ref alive and re-reading storage on every event. `release()` is the other half: `useWishlist()`
 * calls it from `onUnmounted`, and the last consumer leaving takes the listener with it.
 */
export function createWishlistStore(options: { account?: WishlistAccount } = {}): WishlistStore {
  const items = ref<string[]>([]) as Ref<string[]>;
  const source = ref<'browser' | 'account'>('browser');
  const notice = ref<WishlistNotice | null>(null) as Ref<WishlistNotice | null>;
  /** Product ids by handle, for the products the account answered or a caller named. */
  const ids = new Map<string, string>();
  /** The account's writes, one at a time in the shopper's order. */
  let accountWrites: Promise<void> = Promise.resolve();
  let signingIn: Promise<void> | null = null;
  /** Has storage been read into `items` yet — separate from whether anyone is listening. */
  let read = false;
  /** Live consumers, so the last one to unmount is the one that drops the listener. */
  let consumers = 0;
  let unsubscribe: (() => void) | null = null;

  function reread(): void {
    // Signed in, the list is the account's: another tab's browser list says nothing about it.
    if (source.value === 'account') return;
    items.value = readStringList(WISHLIST_KEY);
  }

  /**
   * The read on its own, with no subscription: what a mutation needs before it writes, so a toggle
   * on a store nobody hydrated cannot put `[handle]` over a saved list. It must not subscribe,
   * because nothing would ever release what it registered.
   */
  function ensureRead(): void {
    if (read) return;
    read = true;
    reread();
  }

  function hydrate(): void {
    consumers += 1;
    ensureRead();
    if (unsubscribe === null) unsubscribe = subscribeToWishlistStorage(reread);
  }

  function release(): void {
    if (consumers > 0) consumers -= 1;
    if (consumers > 0 || unsubscribe === null) return;
    unsubscribe();
    unsubscribe = null;
  }

  function write(next: string[]): void {
    items.value = next;
    writeStringList(WISHLIST_KEY, next);
  }

  /**
   * Signed in: the list on screen changes now, the account a moment later. A refusal puts the
   * handle back where it was and says so once; a full list says that instead.
   */
  function setOnAccount(handle: string, saved: boolean, productId?: string): void {
    const account = options.account!;
    const index = items.value.indexOf(handle);
    items.value = saved ? [handle, ...items.value] : items.value.filter((h) => h !== handle);
    if (productId) ids.set(handle, productId);
    const undo = (failure: WishlistNotice): void => {
      if (source.value !== 'account') return;
      if (saved) items.value = items.value.filter((h) => h !== handle);
      else if (!items.value.includes(handle)) {
        const next = [...items.value];
        next.splice(Math.min(index, next.length), 0, handle);
        items.value = next;
      }
      notice.value = failure;
    };
    accountWrites = accountWrites.then(async () => {
      try {
        let id = ids.get(handle);
        if (id === undefined) {
          id = (await account.resolve([handle])).find(
            (entry) => entry.handle === handle
          )?.productId;
          if (id === undefined) return undo({ kind: 'failed' });
          ids.set(handle, id);
        }
        const result = saved ? await account.add(id) : await account.remove(id);
        if (result.ok) return;
        undo(
          result.errorId === 'ACCOUNT_FAVOURITE_LIMIT'
            ? { kind: 'full', limit: result.limit ?? null, atSignIn: false }
            : { kind: 'failed' }
        );
      } catch {
        undo({ kind: 'failed' });
      }
    });
  }

  async function addBrowserList(account: WishlistAccount): Promise<void> {
    const listed = await account.list();
    // An account that cannot say what it holds (an older platform, a failed read) gets nothing
    // added, and the browser's list stays on screen.
    if (!listed.ok) return;
    const local = readStringList(WISHLIST_KEY);
    const onAccount = new Set(listed.data.map((entry) => entry.handle));
    const missing = local.filter((handle) => !onAccount.has(handle));
    const added: WishlistEntry[] = [];
    /** Handles not sent for a reason the next page may not have: they stay in the browser. */
    let unsent: string[] = [];
    if (missing.length > 0) {
      let found: WishlistEntry[] = [];
      try {
        found = await account.resolve(missing);
      } catch {
        unsent = missing;
      }
      const byHandle = new Map(found.map((entry) => [entry.handle, entry]));
      // Oldest first, so the product saved last here is the newest on the account too.
      const queue = missing.flatMap((handle) => byHandle.get(handle) ?? []).reverse();
      for (const [index, entry] of queue.entries()) {
        const result = await account.add(entry.productId);
        if (result.ok) {
          added.unshift(entry);
          continue;
        }
        if (result.errorId === 'ACCOUNT_FAVOURITE_LIMIT') {
          notice.value = { kind: 'full', limit: result.limit ?? null, atSignIn: true };
        } else {
          unsent = queue.slice(index).map((rest) => rest.handle);
        }
        break;
      }
    }
    // What was added, was on the account already, is over the limit or is no longer sold leaves the
    // browser; anything saved here meanwhile stays, and the next page adds it.
    const handled = new Set(local.filter((handle) => !unsent.includes(handle)));
    writeStringList(
      WISHLIST_KEY,
      readStringList(WISHLIST_KEY).filter((handle) => !handled.has(handle))
    );
    for (const entry of [...added, ...listed.data]) ids.set(entry.handle, entry.productId);
    source.value = 'account';
    read = true;
    items.value = [...new Set([...added, ...listed.data].map((entry) => entry.handle))];
  }

  function signIn(): Promise<void> {
    const account = options.account;
    if (account === undefined) return Promise.resolve();
    signingIn ??= addBrowserList(account)
      .catch(() => undefined)
      .finally(() => {
        signingIn = null;
      });
    return signingIn;
  }

  function signOut(): void {
    if (source.value === 'browser') return;
    source.value = 'browser';
    ids.clear();
    read = true;
    reread();
  }

  return {
    items,
    count: computed(() => items.value.length),
    hydrate,
    release,
    source,
    notice,
    signIn,
    signOut,
    has(handle) {
      return items.value.includes(handle);
    },
    toggle(handle, productId) {
      if (source.value === 'account') {
        const saved = !items.value.includes(handle);
        setOnAccount(handle, saved, productId);
        return saved;
      }
      ensureRead();
      const saved = !items.value.includes(handle);
      // Newest first, like `recentlyViewed`: the wishlist page renders the list in order, and the
      // product a shopper just saved is the one they are most likely looking for.
      write(
        saved ? [handle, ...items.value] : items.value.filter((existing) => existing !== handle)
      );
      return saved;
    },
    remove(handle, productId) {
      if (source.value === 'account') {
        if (items.value.includes(handle)) setOnAccount(handle, false, productId);
        return;
      }
      ensureRead();
      if (!items.value.includes(handle)) return;
      write(items.value.filter((existing) => existing !== handle));
    },
    clear() {
      if (source.value === 'account') {
        for (const handle of [...items.value]) setOnAccount(handle, false);
        return;
      }
      ensureRead();
      if (items.value.length === 0) return;
      write([]);
    },
  };
}
