import { describe, expect, it, vi } from 'vitest';
import {
  addressSuggestionsOffered,
  addressSuggestionsReady,
  createAddressLookup,
  DEFAULT_ELDRA_LOOKUP_BASE_URL,
  ELDRA_SAME_ORIGIN_LOOKUP_PATH,
  postcodeLookupReady,
} from '../index';

const answer = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/** WS-1933: the checkout's postcode and address lookup, for any storefront. */
describe('address readiness', () => {
  it('looks up a whole Icelandic postcode only', () => {
    expect(postcodeLookupReady('IS', '600')).toBe(true);
    expect(postcodeLookupReady('is', ' 101 ')).toBe(true);
    expect(postcodeLookupReady('IS', '60')).toBe(false);
    expect(postcodeLookupReady('IS', '6000')).toBe(false);
    expect(postcodeLookupReady('DK', '2100')).toBe(false);
    expect(postcodeLookupReady(undefined, undefined)).toBe(false);
  });

  it('suggests addresses where there is a register, from three letters', () => {
    expect(addressSuggestionsOffered('IS')).toBe(true);
    expect(addressSuggestionsOffered('GB')).toBe(false);
    expect(addressSuggestionsReady('IS', 'Lau')).toBe(true);
    expect(addressSuggestionsReady('IS', ' La ')).toBe(false);
    expect(addressSuggestionsReady('GB', 'Baker Street')).toBe(false);
  });
});

describe('createAddressLookup', () => {
  it('reads the checkout host by default and the site router path when told', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      answer(200, { country: 'IS', postcode: '600', city: 'Akureyri' })
    );
    await createAddressLookup({ fetch }).lookupPostcode('is', '600');
    await createAddressLookup({ fetch, baseUrl: ELDRA_SAME_ORIGIN_LOOKUP_PATH }).lookupPostcode(
      'IS',
      '600'
    );
    await createAddressLookup({ fetch, baseUrl: '' }).lookupPostcode('IS', '600');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `${DEFAULT_ELDRA_LOOKUP_BASE_URL}/postcodes/IS/600`,
      '/_eldra/postcodes/IS/600',
      '/postcodes/IS/600',
    ]);
  });

  it('names the town of a postcode, with its province, once per postcode', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      answer(200, { country: 'IS', postcode: '600', city: 'Akureyri', province: 'NE', extra: 1 })
    );
    const lookup = createAddressLookup({ fetch });
    expect(await lookup.lookupPostcode('IS', '600')).toEqual({ city: 'Akureyri', province: 'NE' });
    expect(await lookup.lookupPostcode('IS', ' 600')).toEqual({ city: 'Akureyri', province: 'NE' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('asks nothing for a code still being typed, and keeps a 404 as no town', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      answer(404, { errorId: 'POSTCODE_NOT_FOUND' })
    );
    const lookup = createAddressLookup({ fetch });
    expect(await lookup.lookupPostcode('IS', '60')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(await lookup.lookupPostcode('IS', '999')).toBeNull();
    expect(await lookup.lookupPostcode('IS', '999')).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('asks again after a failure, never throwing', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(answer(503, { errorId: 'POSTCODES_UNAVAILABLE' }))
      .mockResolvedValueOnce(answer(200, { city: 'Reykjavík' }));
    const lookup = createAddressLookup({ fetch });
    expect(await lookup.lookupPostcode('IS', '101')).toBeNull();
    expect(await lookup.lookupPostcode('IS', '101')).toBeNull();
    expect(await lookup.lookupPostcode('IS', '101')).toEqual({ city: 'Reykjavík' });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('suggests addresses for the typed text alone, folded, and drops malformed rows', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      answer(200, {
        country: 'IS',
        suggestions: [
          { street: 'Bæjarlind 8', postcode: '201', city: 'Kópavogur' },
          { street: 'Bæjarlind', postcode: '' },
          { street: '' },
          'junk',
        ],
      })
    );
    const lookup = createAddressLookup({ fetch, baseUrl: '/_eldra//' });
    expect(await lookup.suggestAddresses('is', ' Bæjarlind 8 ')).toEqual([
      { street: 'Bæjarlind 8', postcode: '201', city: 'Kópavogur' },
      { street: 'Bæjarlind' },
    ]);
    await lookup.suggestAddresses('IS', 'bæjarlind 8');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `/_eldra/addresses/IS?q=${encodeURIComponent('bæjarlind 8')}`,
    ]);
  });

  it('suggests nothing for a short text, a country without a register or a failure', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => answer(500, {}));
    const lookup = createAddressLookup({ fetch });
    expect(await lookup.suggestAddresses('IS', 'La')).toEqual([]);
    expect(await lookup.suggestAddresses('GB', 'Baker Street')).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
    expect(await lookup.suggestAddresses('IS', 'Laugavegur')).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
