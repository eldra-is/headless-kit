// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  createEldraAccountSession,
  createEldraClient,
  EldraHttpError,
  type EldraAccountSessionClient,
  type EldraHttpRequest,
} from '@eldrajs/sdk';
import { accountFailure, createGatewayAccount } from '../../app/storefront/account';
import { createDemoAccount } from '../../app/storefront/accountDemo';
import { DEMO_DATA_TYPES } from '../../app/storefront/accountDemoData';
import { mapConsentNotice, mapDataEntry, mapDataType } from '../../app/storefront/dataTypes';

const SIGNED_IN = {
  signedIn: true,
  user: { email: 'a@example.is', firstName: 'Ásta', lastName: 'Jóns' },
  activeCustomer: { id: 'cust-1', name: 'Ásta Jóns', type: 'PERSON', role: 'ADMIN' },
  customers: [{ id: 'cust-1', name: 'Ásta Jóns', type: 'PERSON', role: 'ADMIN' }],
};

function sessions(): EldraAccountSessionClient {
  return {
    loginUrl: createEldraAccountSession().loginUrl,
    session: vi.fn(async () => SIGNED_IN),
    logout: vi.fn(async () => undefined),
    setActiveCustomer: vi.fn(async () => undefined),
    checkoutHandoff: vi.fn(async () => 'h-code'),
  };
}

function gateway(answer: (request: EldraHttpRequest) => unknown) {
  const requests: EldraHttpRequest[] = [];
  const client = createEldraClient({
    apiBaseUrl: 'https://shop.example/_eldra/api',
    orgId: 'org-1',
    cartAccessTokens: false,
    httpClient: (async (request: EldraHttpRequest) => {
      requests.push(request);
      return answer(request);
    }) as never,
  });
  const account = createGatewayAccount(client, {
    available: true,
    locale: () => 'is-IS',
    session: sessions(),
  });
  return { account, requests };
}

function problem(status: number, errorId: string, errors?: Record<string, unknown>) {
  const body = { status, errorId, ...(errors ? { errors } : {}) };
  return new EldraHttpError(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/problem+json' },
    }),
    body
  );
}

const RAW_TYPE = {
  id: '6f1c2f7e-0000-4000-8000-000000000001',
  key: 'prescription',
  name: 'Prescription',
  usedOn: ['ACCOUNTS'],
  entries: 'MANY',
  version: 3,
  fields: [
    {
      key: 'right',
      type: 'DECIMAL',
      required: true,
      sensitive: true,
      label: 'Right eye',
      help: 'From your optician',
      options: null,
      validation: { min: -20, max: 20, pattern: undefined },
      extra: 'dropped',
    },
    {
      key: 'lens',
      type: 'SINGLE_CHOICE',
      required: false,
      sensitive: false,
      label: 'Lens',
      options: [
        { key: 'single', label: 'Single vision', colour: 'red' },
        { key: 7, label: 'Not an option' },
      ],
    },
    { key: 'hologram', type: 'HOLOGRAM', required: false, sensitive: false, label: 'From later' },
    {
      key: 'code',
      type: 'TEXT',
      required: false,
      sensitive: false,
      label: 'Code',
      options: [],
      validation: { pattern: '[A-Z]{3}' },
    },
  ],
};

describe('the data type mappers', () => {
  it('keep what the theme renders and drop every member it does not know', () => {
    expect(mapDataType(RAW_TYPE)).toEqual({
      key: 'prescription',
      name: 'Prescription',
      entries: 'MANY',
      fields: [
        {
          key: 'right',
          type: 'DECIMAL',
          label: 'Right eye',
          help: 'From your optician',
          required: true,
          sensitive: true,
          options: [],
          min: -20,
          max: 20,
        },
        {
          key: 'lens',
          type: 'SINGLE_CHOICE',
          label: 'Lens',
          required: false,
          sensitive: false,
          options: [{ key: 'single', label: 'Single vision' }],
        },
        {
          key: 'code',
          type: 'TEXT',
          label: 'Code',
          required: false,
          sensitive: false,
          options: [],
          pattern: '[A-Z]{3}',
        },
      ],
    });
    expect(mapDataType({ ...RAW_TYPE, entries: 'SOME' })).toBeNull();
    expect(mapDataType({ name: 'No key' })).toBeNull();
    expect(mapDataType(null)).toBeNull();
  });

  it('hide a type whose required field the theme cannot render, never show it without one', () => {
    const later = {
      key: 'scan',
      type: 'HOLOGRAM',
      required: true,
      sensitive: false,
      label: 'Scan',
    };
    expect(mapDataType({ ...RAW_TYPE, fields: [...RAW_TYPE.fields, later] })).toBeNull();
    // An optional one is only left out (`hologram` above), and the type stays.
    expect(mapDataType({ ...RAW_TYPE, fields: [{ ...later, required: false }] })).toMatchObject({
      key: 'prescription',
      fields: [],
    });
  });

  it('keep a hidden value hidden, and a value only in a shape a field takes', () => {
    expect(
      mapDataEntry({
        id: 'e-1',
        typeKey: 'prescription',
        label: 'Reading glasses',
        values: {
          right: { hidden: true },
          left: { value: '-1.25' },
          count: { value: 2 },
          worn: { value: true },
          lenses: { value: ['single', 'tinted'] },
          cleared: { value: null },
          object: { value: { nested: 1 } },
          mixed: { value: ['a', 1] },
          extra: { value: 'kept', hidden: false, note: 'dropped' },
          broken: 'not an object',
        },
        sensitive: ['right', 'left', 3],
        consentedAt: '2026-12-13T10:00:00Z',
        updatedAt: '2026-12-13T10:00:00Z',
        createdBy: 'dropped',
      })
    ).toEqual({
      id: 'e-1',
      typeKey: 'prescription',
      label: 'Reading glasses',
      values: {
        right: { hidden: true },
        left: { value: '-1.25' },
        count: { value: 2 },
        worn: { value: true },
        lenses: { value: ['single', 'tinted'] },
        cleared: { value: null },
        extra: { value: 'kept' },
      },
      sensitive: ['right', 'left'],
      updatedAt: '2026-12-13T10:00:00Z',
    });
    expect(mapDataEntry({ id: 'e-2', typeKey: 'pet', values: {}, sensitive: [] })).toEqual({
      id: 'e-2',
      typeKey: 'pet',
      values: {},
      sensitive: [],
      updatedAt: '',
    });
    expect(mapDataEntry({ typeKey: 'pet' })).toBeNull();
  });

  it('read the consent notice, or nothing when it has no words', () => {
    expect(mapConsentNotice({ version: '2026-12-13', text: 'I agree.', extra: 1 })).toEqual({
      version: '2026-12-13',
      text: 'I agree.',
    });
    expect(mapConsentNotice({ version: '2026-12-13' })).toBeNull();
  });
});

describe('a refused data entry write', () => {
  it('carries the reason each field was refused for', () => {
    expect(
      accountFailure(
        problem(422, 'DATA_TYPE_VALUES_INVALID', {
          fields: { right: 'ABOVE_MAX', code: 'PATTERN_MISMATCH', odd: 4 },
        })
      )
    ).toEqual({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_TYPE_VALUES_INVALID',
      fields: { right: 'ABOVE_MAX', code: 'PATTERN_MISMATCH' },
    });
    // Another refusal's list of field names is not a field-to-reason map.
    expect(
      accountFailure(problem(409, 'ACCOUNT_FIELD_NOT_EDITABLE', { fields: ['phone'] }))
    ).toEqual({ ok: false, reason: 'conflict', errorId: 'ACCOUNT_FIELD_NOT_EDITABLE' });
  });

  it('names the label for a label the platform refused', () => {
    expect(
      accountFailure(problem(400, 'DATA_ENTRY_LABEL_INVALID', { reason: 'REQUIRED' }))
    ).toEqual({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_ENTRY_LABEL_INVALID',
      fields: { label: 'REQUIRED' },
    });
  });

  it('maps every refusal of the data routes to a reason a block can word', () => {
    const cases: Array<[number, string, Record<string, unknown> | undefined, object]> = [
      [409, 'DATA_ENTRY_LIMIT_REACHED', { limit: 20 }, { reason: 'conflict', limit: 20 }],
      [422, 'DATA_ENTRY_CONSENT_REQUIRED', undefined, { reason: 'invalid' }],
      [409, 'DATA_ENTRY_CONSENT_CHANGED', undefined, { reason: 'conflict' }],
      [403, 'SHOP_REAUTH_REQUIRED', { maxAgeSeconds: 900 }, { reason: 'reauth' }],
      [403, 'ACCOUNT_ADMIN_REQUIRED', undefined, { reason: 'forbidden' }],
      [403, 'FEATURE_DISABLED', undefined, { reason: 'unavailable' }],
      [404, 'DATA_ENTRY_NOT_FOUND', undefined, { reason: 'not-found' }],
      [404, 'DATA_TYPE_NOT_FOUND', undefined, { reason: 'not-found' }],
      [409, 'DATA_TYPE_ARCHIVED', undefined, { reason: 'conflict' }],
      [409, 'DATA_TYPE_NOT_USED_ON', undefined, { reason: 'conflict' }],
      [409, 'DATA_ENTRY_CHANGED', undefined, { reason: 'conflict' }],
      [409, 'DATA_TYPE_CHANGED', undefined, { reason: 'conflict' }],
      [503, 'DATA_ENTRY_CONSENT_NOTICE_UNAVAILABLE', undefined, { reason: 'unavailable' }],
      [503, 'DATA_ENTRY_VAULT_UNAVAILABLE', undefined, { reason: 'unavailable' }],
    ];
    for (const [status, errorId, errors, expected] of cases) {
      expect(accountFailure(problem(status, errorId, errors)), errorId).toEqual({
        ok: false,
        errorId,
        ...expected,
      });
    }
  });
});

describe('the gateway account’s saved data', () => {
  it('reads the types kept on accounts in the page’s language, as nobody in particular', async () => {
    const { account, requests } = gateway(() => ({ data: [RAW_TYPE, { key: 'x' }] }));
    await account.loadSession();

    const result = await account.dataTypes();
    expect(result).toMatchObject({ ok: true, data: [{ key: 'prescription' }] });
    expect(requests[0]!.url).toBe(
      'https://shop.example/_eldra/api/customer/v1/data-types?usedOn=ACCOUNTS&locale=is-IS'
    );
    expect(requests[0]!.headers.get('X-Customer-Id')).toBeNull();
  });

  it('lists the active customer’s entries and whether private values are shown', async () => {
    const { account, requests } = gateway(() => ({
      items: [
        {
          id: 'e-1',
          typeKey: 'prescription',
          label: 'Reading glasses',
          values: { right: { hidden: true } },
          sensitive: ['right'],
          updatedAt: '2026-12-13T10:00:00Z',
        },
      ],
      revealed: false,
    }));
    await account.loadSession();

    await expect(account.dataEntries()).resolves.toEqual({
      ok: true,
      data: {
        items: [
          {
            id: 'e-1',
            typeKey: 'prescription',
            label: 'Reading glasses',
            values: { right: { hidden: true } },
            sensitive: ['right'],
            updatedAt: '2026-12-13T10:00:00Z',
          },
        ],
        revealed: false,
      },
    });
    expect(requests[0]!.url).toBe('https://shop.example/_eldra/api/account/v1/data');
    expect(requests[0]!.headers.get('X-Customer-Id')).toBe('cust-1');
  });

  it('creates an entry with its type, label, values and consent', async () => {
    const { account, requests } = gateway((request) => ({
      id: 'e-9',
      typeKey: 'prescription',
      label: 'Sunglasses',
      values: { right: { hidden: true } },
      sensitive: ['right'],
      updatedAt: '2026-12-13T10:00:00Z',
      echo: request.body,
    }));
    await account.loadSession();

    const result = await account.saveDataEntry(null, 'prescription', {
      label: 'Sunglasses',
      values: { right: '-1,25' },
      consent: { noticeVersion: '2026-12-13' },
    });
    expect(result).toMatchObject({ ok: true, data: { id: 'e-9', label: 'Sunglasses' } });
    expect(requests[0]!.method).toBe('POST');
    expect(requests[0]!.url).toBe('https://shop.example/_eldra/api/account/v1/data');
    expect(requests[0]!.headers.get('X-Customer-Id')).toBe('cust-1');
    expect(JSON.parse(String(requests[0]!.body))).toEqual({
      typeKey: 'prescription',
      label: 'Sunglasses',
      values: { right: '-1,25' },
      consent: { noticeVersion: '2026-12-13' },
    });
  });

  // Review Focus 5: a field the form did not send keeps its stored value, so a hidden private value
  // must never be sent back, blank or otherwise.
  it('changes an entry with exactly the values given, never one it was not handed', async () => {
    const { account, requests } = gateway(() => ({
      id: 'e-1',
      typeKey: 'prescription',
      values: {},
      sensitive: ['right', 'left'],
      updatedAt: '2026-12-13T10:00:00Z',
    }));
    await account.loadSession();

    await account.saveDataEntry('e-1', 'prescription', { values: { note: 'New frames' } });
    await account.saveDataEntry('e-1', 'prescription', { label: 'Old', values: { note: null } });

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'PATCH https://shop.example/_eldra/api/account/v1/data/e-1',
      'PATCH https://shop.example/_eldra/api/account/v1/data/e-1',
    ]);
    expect(JSON.parse(String(requests[0]!.body))).toEqual({ values: { note: 'New frames' } });
    expect(JSON.parse(String(requests[1]!.body))).toEqual({
      label: 'Old',
      values: { note: null },
    });
  });

  it('removes an entry and reads the consent words in the page’s language', async () => {
    const { account, requests } = gateway((request) =>
      request.method === 'GET' ? { version: '2026-12-13', text: 'I agree.' } : undefined
    );
    await account.loadSession();

    await expect(account.removeDataEntry('e-1')).resolves.toEqual({ ok: true, data: null });
    await expect(account.dataConsentNotice()).resolves.toEqual({
      ok: true,
      data: { version: '2026-12-13', text: 'I agree.' },
    });
    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'DELETE https://shop.example/_eldra/api/account/v1/data/e-1',
      'GET https://shop.example/_eldra/api/account/v1/data/consent-notice?locale=is-IS',
    ]);
  });

  it('answers a notice without words as unavailable', async () => {
    const { account } = gateway(() => ({ version: '1' }));
    await account.loadSession();
    await expect(account.dataConsentNotice()).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
      errorId: 'DATA_ENTRY_CONSENT_NOTICE_UNAVAILABLE',
    });
  });
});

describe('the demo account’s saved data', () => {
  async function demo(options: Partial<Parameters<typeof createDemoAccount>[0]> = {}) {
    const account = createDemoAccount({ lines: [], ...options });
    await account.loadSession();
    return account;
  }

  it('has a prescription kept many times and one type that uses every field type', async () => {
    const account = await demo();
    const types = await account.dataTypes();
    if (!types.ok) throw new Error('no types');
    const [prescription, all] = types.data;
    expect(prescription).toMatchObject({ entries: 'MANY' });
    expect(prescription!.fields.some((field) => field.sensitive && field.type === 'DECIMAL')).toBe(
      true
    );
    expect(prescription!.fields.some((field) => field.type === 'DATE')).toBe(true);
    expect(all).toMatchObject({ entries: 'ONE' });
    expect(new Set(all!.fields.map((field) => field.type))).toEqual(
      new Set([
        'TEXT',
        'LONG_TEXT',
        'NUMBER',
        'DECIMAL',
        'SINGLE_CHOICE',
        'MULTIPLE_CHOICE',
        'DATE',
        'YES_NO',
      ])
    );
    const text = all!.fields.find((field) => field.type === 'TEXT')!;
    expect(text).toMatchObject({ min: expect.any(Number), max: expect.any(Number) });
    expect(text.pattern).toEqual(expect.any(String));
    const several = all!.fields.find((field) => field.type === 'MULTIPLE_CHOICE')!;
    expect(several).toMatchObject({ min: expect.any(Number), max: expect.any(Number) });
    expect(all!.fields.find((field) => field.type === 'NUMBER')).toMatchObject({
      min: expect.any(Number),
      max: expect.any(Number),
    });
    expect(types.data).toEqual(DEMO_DATA_TYPES);
  });

  it('leaves a retired field’s stored value out of what it shows', async () => {
    const account = await demo();
    const entries = await account.dataEntries();
    if (!entries.ok) throw new Error('no entries');
    const one = entries.data.items.find((entry) => entry.typeKey === 'all-fields')!;
    const known = new Set(DEMO_DATA_TYPES[1]!.fields.map((field) => field.key));
    expect(Object.keys(one.values).length).toBeGreaterThan(0);
    expect(Object.keys(one.values).every((key) => known.has(key))).toBe(true);
    // The retired field still holds a value: giving it a new one is refused, clearing it is not.
    await expect(
      account.saveDataEntry(one.id, 'all-fields', { values: { favourite_colour: 'Teal' } })
    ).resolves.toMatchObject({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_TYPE_VALUES_INVALID',
      fields: { favourite_colour: 'RETIRED' },
    });
    await expect(
      account.saveDataEntry(one.id, 'all-fields', { values: { favourite_colour: null } })
    ).resolves.toMatchObject({ ok: true });
  });

  it('refuses a second entry of a type kept once', async () => {
    const account = await demo();
    await expect(
      account.saveDataEntry(null, 'all-fields', { values: { nickname: 'Avery' } })
    ).resolves.toEqual({
      ok: false,
      reason: 'conflict',
      errorId: 'DATA_ENTRY_LIMIT_REACHED',
      limit: 1,
    });
  });

  it('hides private values until a recent sign-in, and then asks for one to set them', async () => {
    const account = await demo({ dataRevealed: false });
    const entries = await account.dataEntries();
    if (!entries.ok) throw new Error('no entries');
    expect(entries.data.revealed).toBe(false);
    const glasses = entries.data.items.find((entry) => entry.typeKey === 'prescription')!;
    for (const key of glasses.sensitive) {
      if (glasses.values[key]) expect(glasses.values[key]).toEqual({ hidden: true });
    }
    await expect(
      account.saveDataEntry(glasses.id, 'prescription', {
        values: { right_sphere: '-1.5' },
        consent: { noticeVersion: 'demo-1' },
      })
    ).resolves.toMatchObject({ ok: false, reason: 'reauth', errorId: 'SHOP_REAUTH_REQUIRED' });
    // A value that is not private takes a sign-in of any age.
    await expect(
      account.saveDataEntry(glasses.id, 'prescription', { label: 'Readers', values: {} })
    ).resolves.toMatchObject({ ok: true, data: { label: 'Readers' } });
  });

  it('asks for consent to keep a private value, and for the current words', async () => {
    const account = await demo();
    const notice = await account.dataConsentNotice();
    if (!notice.ok) throw new Error('no notice');
    const input = {
      label: 'Sunglasses',
      values: { right_sphere: '-2.25', examined: '2026-11-30' },
    };

    await expect(account.saveDataEntry(null, 'prescription', input)).resolves.toMatchObject({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_ENTRY_CONSENT_REQUIRED',
    });
    await expect(
      account.saveDataEntry(null, 'prescription', { ...input, consent: { noticeVersion: 'old' } })
    ).resolves.toMatchObject({
      ok: false,
      reason: 'conflict',
      errorId: 'DATA_ENTRY_CONSENT_CHANGED',
    });
    const saved = await account.saveDataEntry(null, 'prescription', {
      ...input,
      consent: { noticeVersion: notice.data.version },
    });
    expect(saved).toMatchObject({
      ok: true,
      data: {
        typeKey: 'prescription',
        label: 'Sunglasses',
        values: { right_sphere: { value: -2.25 } },
      },
    });
  });

  it('refuses a missing required value, and a kept-many entry without a label', async () => {
    const account = await demo();
    await expect(
      account.saveDataEntry(null, 'prescription', {
        label: 'Spare',
        values: { right_sphere: '-1' },
        consent: { noticeVersion: 'demo-1' },
      })
    ).resolves.toMatchObject({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_TYPE_VALUES_INVALID',
      fields: { examined: 'REQUIRED' },
    });
    await expect(
      account.saveDataEntry(null, 'prescription', { values: { examined: '2026-11-30' } })
    ).resolves.toMatchObject({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_ENTRY_LABEL_INVALID',
      fields: { label: 'REQUIRED' },
    });
    await expect(
      account.saveDataEntry('data-all-fields', 'all-fields', {
        values: { household: 'three', shoe_size: '42,5' },
      })
    ).resolves.toEqual({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_TYPE_VALUES_INVALID',
      fields: { household: 'WRONG_TYPE' },
    });
  });

  it('keeps an update’s untouched values, clears a null and removes an entry', async () => {
    const account = await demo();
    const before = await account.dataEntries();
    if (!before.ok) throw new Error('no entries');
    const glasses = before.data.items.find((entry) => entry.typeKey === 'prescription')!;

    const changed = await account.saveDataEntry(glasses.id, 'prescription', {
      values: { notes: null },
    });
    if (!changed.ok) throw new Error('not saved');
    expect(changed.data.values.notes).toBeUndefined();
    expect(changed.data.values.right_sphere).toEqual(glasses.values.right_sphere);

    await expect(account.removeDataEntry(glasses.id)).resolves.toEqual({ ok: true, data: null });
    await expect(account.removeDataEntry(glasses.id)).resolves.toMatchObject({
      ok: false,
      reason: 'not-found',
      errorId: 'DATA_ENTRY_NOT_FOUND',
    });
  });

  it('lets a company’s buyer read the entries but not change them', async () => {
    const account = await demo({ mode: 'business' });
    await expect(account.dataEntries()).resolves.toMatchObject({ ok: true });
    await expect(account.removeDataEntry('data-glasses')).resolves.toMatchObject({
      ok: false,
      reason: 'forbidden',
      errorId: 'ACCOUNT_ADMIN_REQUIRED',
    });
  });

  it('numbers new entries in turn, and hands out types the caller cannot change for it', async () => {
    const account = await demo();
    const first = await account.saveDataEntry(null, 'prescription', {
      label: 'Spare',
      values: { right_sphere: '1', examined: '2026-01-05' },
      consent: { noticeVersion: 'demo-1' },
    });
    const second = await account.saveDataEntry(null, 'prescription', {
      label: 'Sports',
      values: { right_sphere: '1', examined: '2026-02-05' },
      consent: { noticeVersion: 'demo-1' },
    });
    expect(first).toMatchObject({ ok: true, data: { id: 'data-prescription-1' } });
    expect(second).toMatchObject({ ok: true, data: { id: 'data-prescription-2' } });

    const given = await account.dataTypes();
    if (!given.ok) throw new Error('no types');
    given.data[0]!.fields[0]!.label = 'Changed';
    given.data[1]!.fields.find((field) => field.type === 'SINGLE_CHOICE')!.options.pop();
    given.data.pop();
    await expect(account.dataTypes()).resolves.toEqual({ ok: true, data: DEMO_DATA_TYPES });
    expect(DEMO_DATA_TYPES[0]!.fields[0]!.label).toBe('Right eye (SPH)');
  });

  it('answers a shop without saved data as the feature being off', async () => {
    const account = await demo({ dataTypes: 'disabled' });
    await expect(account.dataTypes()).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
      errorId: 'FEATURE_DISABLED',
    });
    await expect(account.dataEntries()).resolves.toMatchObject({ reason: 'unavailable' });
  });
});
