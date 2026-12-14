/**
 * The action a `reauth` refusal interrupted, kept in this tab while the person signs in again
 * (docs/my-account.md, "A fresh sign-in for deleting"), so the page they come back to can offer it
 * again. `sessionStorage`, not the return URL: a card id has no business in an address bar, a
 * server's log or the shop's analytics. It is read once, only on the page that kept it, and only
 * within the 15 minutes a fresh sign-in counts for.
 */
export type AccountReauthAction =
  | { action: 'delete-account' }
  | { action: 'remove-card'; cardId: string }
  | { action: 'edit-private-data' };

const KEY = 'eldra-account-reauth';
export const ACCOUNT_REAUTH_WINDOW_MS = 15 * 60 * 1000;

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function rememberReauth(path: string, pending: AccountReauthAction, now = Date.now()): void {
  try {
    storage()?.setItem(KEY, JSON.stringify({ ...pending, path, at: now }));
  } catch {
    // Private mode or a full quota: the person comes back and starts the action again.
  }
}

/** The action kept for `path`, removed as it is read; `null` for none, another page's or a stale one. */
export function takeReauth(path: string, now = Date.now()): AccountReauthAction | null {
  const store = storage();
  let raw: string | null = null;
  try {
    raw = store?.getItem(KEY) ?? null;
    store?.removeItem(KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  let kept: Record<string, unknown>;
  try {
    kept = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!kept || typeof kept !== 'object' || kept.path !== path) return null;
  const at = typeof kept.at === 'number' ? kept.at : Number.NaN;
  if (!(now - at >= 0 && now - at <= ACCOUNT_REAUTH_WINDOW_MS)) return null;
  if (kept.action === 'delete-account') return { action: 'delete-account' };
  if (kept.action === 'edit-private-data') return { action: 'edit-private-data' };
  if (kept.action === 'remove-card' && typeof kept.cardId === 'string' && kept.cardId !== '') {
    return { action: 'remove-card', cardId: kept.cardId };
  }
  return null;
}
