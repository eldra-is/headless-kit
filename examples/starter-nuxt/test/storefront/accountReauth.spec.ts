// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  ACCOUNT_REAUTH_WINDOW_MS,
  rememberReauth,
  takeReauth,
} from '../../app/storefront/accountReauth';

afterEach(() => window.sessionStorage.clear());

describe('the action kept for a fresh sign-in', () => {
  it('is read once, on the page that kept it', () => {
    rememberReauth('/account', { action: 'remove-card', cardId: 'card-1' }, 1_000);
    expect(takeReauth('/account', 2_000)).toEqual({ action: 'remove-card', cardId: 'card-1' });
    expect(takeReauth('/account', 2_000)).toBeNull();

    rememberReauth('/account-data', { action: 'edit-private-data' }, 1_000);
    expect(takeReauth('/account-data', 2_000)).toEqual({ action: 'edit-private-data' });

    rememberReauth('/account', { action: 'delete-account' }, 1_000);
    expect(takeReauth('/account-orders', 2_000)).toBeNull();
    expect(takeReauth('/account', 2_000)).toBeNull();
  });

  it('lapses with the 15 minutes a fresh sign-in counts for', () => {
    rememberReauth('/account', { action: 'delete-account' }, 0);
    expect(takeReauth('/account', ACCOUNT_REAUTH_WINDOW_MS)).toEqual({ action: 'delete-account' });
    rememberReauth('/account', { action: 'delete-account' }, 0);
    expect(takeReauth('/account', ACCOUNT_REAUTH_WINDOW_MS + 1)).toBeNull();
    rememberReauth('/account', { action: 'delete-account' }, 10);
    expect(takeReauth('/account', 0)).toBeNull();
  });

  it('ignores anything it did not write', () => {
    for (const raw of [
      'not json',
      'null',
      JSON.stringify({ action: 'remove-card', path: '/account', at: 0 }),
      JSON.stringify({ action: 'something-else', path: '/account', at: 0 }),
      JSON.stringify({ action: 'delete-account', path: '/account' }),
    ]) {
      window.sessionStorage.setItem('eldra-account-reauth', raw);
      expect(takeReauth('/account', 1), raw).toBeNull();
    }
  });
});
