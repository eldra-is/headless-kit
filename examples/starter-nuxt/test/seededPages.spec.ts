import { describe, expect, it } from 'vitest';
import { SEEDED_PAGE_SLUGS } from '../app/seededPages';
import { starterPages } from '../app/templates';

describe('SEEDED_PAGE_SLUGS', () => {
  it('lists exactly the pages the theme seeds', () => {
    expect([...SEEDED_PAGE_SLUGS].sort()).toEqual(
      starterPages()
        .map((seed) => seed.page.slug)
        .sort()
    );
  });
});

describe('the account pages', () => {
  it('are seeded for signed-in visitors only, and /sign-in for everyone', () => {
    const audiences = Object.fromEntries(
      starterPages().map((seed) => [seed.page.slug, seed.audience ?? null])
    );
    for (const slug of [
      'account',
      'account-orders',
      'account-order',
      'account-addresses',
      'account-data',
    ]) {
      expect(audiences[slug], slug).toEqual({ audience: 'SIGNED_IN' });
    }
    expect(audiences['sign-in']).toBeNull();
    expect(audiences.cart).toBeNull();
  });
});
