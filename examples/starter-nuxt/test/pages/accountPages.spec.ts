// @vitest-environment jsdom
//
// The seeded account pages (`pages/{sign-in,account,account-orders,account-order,
// account-addresses,account-data}.page.json`, docs/my-account.md): the shared header, the one account block the
// page exists for, the shared footer. What a block spec cannot see: the landmarks around it, one
// `h1` on the whole page, and the seed Core ingests, with the account block's node required.
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../support/axe';
import {
  expectPageLandmarks,
  expectSkipLinkLandsAfterTheHeader,
  mountPage,
  mountPageWithSkipLink,
  pageBlockRoots,
  type PageFixture,
} from '../support/mountPage';
import { settle } from '../support/mountAccountBlock';
import signInPage from '../../pages/sign-in.page.json';
import accountPage from '../../pages/account.page.json';
import ordersPage from '../../pages/account-orders.page.json';
import orderPage from '../../pages/account-order.page.json';
import addressesPage from '../../pages/account-addresses.page.json';
import dataPage from '../../pages/account-data.page.json';
import { starterPages } from '../../app/templates';
import { createDemoStorefront } from '../../app/storefront/demo';

interface AccountPage {
  fixture: PageFixture;
  slug: string;
  title: string;
  block: string;
  /** The `h1` once the demo customer is signed in and the page has read their data. */
  heading: string;
  /** The same `h1` on an Icelandic site, which the seed leaves to the theme's own translation. */
  icelandicHeading: string;
  filters?: Record<string, string[]>;
}

const PAGES: AccountPage[] = [
  {
    fixture: signInPage as unknown as PageFixture,
    slug: 'sign-in',
    title: 'Sign in',
    block: 'account-sign-in',
    heading: 'Sign in',
    icelandicHeading: 'Innskráning',
  },
  {
    fixture: accountPage as unknown as PageFixture,
    slug: 'account',
    title: 'Your account',
    block: 'account-profile',
    heading: 'Your account',
    icelandicHeading: 'Aðgangurinn þinn',
  },
  {
    fixture: ordersPage as unknown as PageFixture,
    slug: 'account-orders',
    title: 'Your orders',
    block: 'account-orders',
    heading: 'Your orders',
    icelandicHeading: 'Pantanirnar þínar',
  },
  {
    fixture: orderPage as unknown as PageFixture,
    slug: 'account-order',
    title: 'Order',
    block: 'account-order',
    heading: 'Order 10482',
    icelandicHeading: 'Pöntun 10482',
    filters: { id: ['order-10482'] },
  },
  {
    fixture: addressesPage as unknown as PageFixture,
    slug: 'account-addresses',
    title: 'Your addresses',
    block: 'account-addresses',
    heading: 'Your addresses',
    icelandicHeading: 'Heimilisföngin þín',
  },
  {
    fixture: dataPage as unknown as PageFixture,
    slug: 'account-data',
    title: 'Your saved details',
    block: 'account-data',
    heading: 'Your saved details',
    icelandicHeading: 'Vistaðar upplýsingar',
  },
];

afterEach(() => {
  document.body.innerHTML = '';
});

async function mountSignedIn(page: AccountPage, locale?: string) {
  const wrapper = await mountPage(page.fixture, {
    storefront: createDemoStorefront({ filters: page.filters }),
    attachTo: document.body,
    locale,
  });
  await settle();
  return wrapper;
}

describe.each(PAGES)('the seeded $slug page', (page) => {
  it('is the shared header, its account block and the shared footer', () => {
    expect(page.fixture.page).toEqual({ slug: page.slug });
    expect(page.fixture.title).toBe(page.title);
    expect(page.fixture.blocks.map((block) => block.apiId)).toEqual([
      'navigation',
      page.block,
      'footer',
    ]);
  });

  it('renders the three landmarks and exactly one h1, the account block’s', async () => {
    const wrapper = await mountSignedIn(page);
    expectPageLandmarks(wrapper);
    const headings = wrapper.findAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0]!.text()).toContain(page.heading);
    expect(pageBlockRoots(wrapper)[1]!.contains(headings[0]!.element)).toBe(true);
  });

  // A seed that writes the English heading into the localized field shows it in every language,
  // and Core keeps the seed: My account read "Your account" on an Icelandic storefront.
  it('writes its heading in the visitor’s language', async () => {
    const wrapper = await mountSignedIn(page, 'is-IS');
    const headings = wrapper.findAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0]!.text()).toContain(page.icelandicHeading);
    expect(headings[0]!.text()).not.toContain(page.heading);
  });

  it('puts the skip link first, landing the visitor after the header', async () => {
    const wrapper = await mountPageWithSkipLink(page.fixture);
    expectSkipLinkLandsAfterTheHeader(wrapper);
    wrapper.unmount();
  });

  it('has no axe violations over the whole page, signed in and signed out', async () => {
    const signedIn = await mountSignedIn(page);
    expect(await axe(signedIn.element)).toHaveNoViolations();
    signedIn.unmount();
    const signedOut = await mountPage(page.fixture, {
      storefront: createDemoStorefront({ account: 'signed-out', filters: page.filters }),
    });
    await settle();
    expect(await axe(signedOut.element)).toHaveNoViolations();
  });
});

describe('the account page seeds', () => {
  it('seed every account page with its block required and the regions placed', () => {
    const seeds = starterPages().filter((seed) =>
      PAGES.some((page) => page.slug === seed.page.slug)
    );
    expect(seeds.map((seed) => seed.page.slug)).toEqual(PAGES.map((page) => page.slug));
    for (const [index, seed] of seeds.entries()) {
      expect(
        seed.blocks.map((entry) => ('role' in entry ? `@${entry.role}` : entry.apiId))
      ).toEqual(['@header', PAGES[index]!.block, '@footer']);
      const required = seed.blocks.filter(
        (entry) => 'required' in entry && entry.required === true
      );
      expect(required).toEqual([expect.objectContaining({ apiId: PAGES[index]!.block })]);
    }
  });
});

describe('who the account pages are seeded for', () => {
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
