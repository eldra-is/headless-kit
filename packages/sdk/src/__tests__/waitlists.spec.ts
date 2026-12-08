import { describe, expect, expectTypeOf, it } from 'vitest';
import { createEldraClient, EldraHttpError, isEldraError } from '../index';
import type {
  EldraHttpRequest,
  EldraProductDrop,
  EldraWaitlistJoinInput,
  EldraWaitlistJoinResult,
  EldraWaitlistNotice,
} from '../index';
import { stubHttpClient } from './support';

function recording(answer: (request: EldraHttpRequest) => unknown) {
  const requests: EldraHttpRequest[] = [];
  const client = createEldraClient({
    apiBaseUrl: 'https://api.example.test/api',
    orgId: 'org-123',
    httpClient: stubHttpClient((request) => {
      requests.push(request);
      return answer(request);
    }),
  });
  return { client, requests };
}

const input: EldraWaitlistJoinInput = {
  productId: 'p-1',
  variantId: 'v-1',
  email: 'a@b.is',
  locale: 'is-IS',
  pagePath: '/vorur/peysa',
  noticeVersion: '2026-12-07',
  newsletter: false,
  turnstileToken: 'tok',
  hp: '',
};

describe('eldra sdk waitlists', () => {
  it('reads the notice on the org-scoped marketing path', async () => {
    const notice = { show: true, version: '2026-12-07', sentence: { 'is-IS': 'x' } };
    const { client, requests } = recording(() => notice);

    const result = await client.waitlists.notice();

    expect(requests[0].method).toBe('GET');
    expect(requests[0].url).toBe('https://api.example.test/api/marketing/v1/waitlists/notice');
    expect(requests[0].headers.get('X-Org-Id')).toBe('org-123');
    expect(result).toBe(notice);
    expectTypeOf(result).toEqualTypeOf<EldraWaitlistNotice>();
  });

  it('posts the sign-up as JSON and answers its status', async () => {
    const { client, requests } = recording(() => ({ status: 'pending' }));

    const result = await client.waitlists.join(input);

    expect(requests[0].method).toBe('POST');
    expect(requests[0].url).toBe('https://api.example.test/api/marketing/v1/waitlists');
    expect(JSON.parse(requests[0].body as string)).toEqual(input);
    expect(result).toEqual({ status: 'pending' });
    expectTypeOf(result).toEqualTypeOf<EldraWaitlistJoinResult>();
  });

  it("sends the client's site on the notice and the sign-up, and lets the input name its own", async () => {
    const site = '0b7c1f3e-5a2d-4c8e-9f10-2a3b4c5d6e7f';
    const requests: EldraHttpRequest[] = [];
    const client = createEldraClient({
      apiBaseUrl: 'https://api.example.test/api',
      orgId: 'org-123',
      siteId: site,
      httpClient: stubHttpClient((request) => {
        requests.push(request);
        return { show: true, status: 'pending' };
      }),
    });

    await client.waitlists.notice();
    await client.waitlists.join(input);
    await client.waitlists.join({ ...input, siteId: 'own-site' });

    expect(requests[0].url).toBe(
      `https://api.example.test/api/marketing/v1/waitlists/notice?siteId=${site}`
    );
    expect(JSON.parse(requests[1].body as string)).toEqual({ ...input, siteId: site });
    expect(JSON.parse(requests[2].body as string).siteId).toBe('own-site');
    expect(requests[1].url).not.toContain('siteId');
  });

  it('rejects a refusal with its errorId and the field it names', async () => {
    const body = {
      code: 'BAD_REQUEST',
      errorId: 'MARKETING_WAITLIST_INVALID',
      errors: { field: 'email', detail: 'not an address' },
    };
    const { client } = recording(() => {
      throw new EldraHttpError(new Response(JSON.stringify(body), { status: 400 }), body);
    });

    const error = await client.waitlists.join(input).catch((caught: unknown) => caught);

    expect(isEldraError(error, 'MARKETING_WAITLIST_INVALID')).toBe(true);
    if (isEldraError(error, 'MARKETING_WAITLIST_INVALID')) {
      expect(error.errors?.field).toBe('email');
      expectTypeOf(error.errors?.field).toEqualTypeOf<string | undefined>();
    }
  });

  it('asks for the drop list words only when told to', async () => {
    const { client, requests } = recording(() => ({ show: true }));

    await client.waitlists.notice(undefined, { kind: 'DROP' });
    await client.waitlists.notice();

    expect(requests[0].url).toBe(
      'https://api.example.test/api/marketing/v1/waitlists/notice?kind=DROP'
    );
    expect(requests[1].url).toBe('https://api.example.test/api/marketing/v1/waitlists/notice');
  });

  it('signs up to a drop with its id and no variant', async () => {
    const { client, requests } = recording(() => ({ status: 'pending' }));
    const { variantId: _variant, ...rest } = input;

    await client.waitlists.join({ ...rest, dropId: 'd-1' });

    const body = JSON.parse(requests[0].body as string);
    expect(body.dropId).toBe('d-1');
    expect('variantId' in body).toBe(false);
  });
});

describe('eldra sdk product drop', () => {
  const drop: EldraProductDrop = {
    id: 'd-1',
    phase: 'UPCOMING',
    launchAt: '2026-12-12T12:00:00Z',
    earlyAccessStartsAt: '2026-12-12T11:00:00Z',
    quantity: 50,
    perCustomerLimit: 1,
    remaining: 50,
  };

  it('reads the drop on the product path and unwraps it', async () => {
    const { client, requests } = recording(() => ({ drop }));

    const result = await client.catalog.getProductDrop('p 1');

    expect(requests[0].method).toBe('GET');
    expect(requests[0].url).toBe('https://api.example.test/api/catalog/v1/products/p%201/drop');
    expect(result).toEqual(drop);
    expectTypeOf(result).toEqualTypeOf<EldraProductDrop | null>();
  });

  it('answers null for a product with no drop', async () => {
    const { client } = recording(() => ({}));

    expect(await client.catalog.getProductDrop('p-1')).toBeNull();
  });
});
