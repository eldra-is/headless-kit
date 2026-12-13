import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AUDIENCES_PATH,
  createAudiencesCollector,
  parsePageAudience,
} from '../src/runtime/audiences';
import { toSitemapPages } from '../src/runtime/crawlOutput';
import { resolveLocaleRouting } from '../src/runtime/locales';

const LIST = '9f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f';

describe('parsePageAudience', () => {
  it('reads everyone, and every restricted audience', () => {
    expect(parsePageAudience(undefined)).toEqual({ kind: 'everyone' });
    expect(parsePageAudience(null)).toEqual({ kind: 'everyone' });
    expect(parsePageAudience({ audience: 'EVERYONE' })).toEqual({ kind: 'everyone' });
    expect(parsePageAudience({ audience: 'SIGNED_OUT' })).toEqual({
      kind: 'restricted',
      audience: { audience: 'SIGNED_OUT' },
    });
    expect(
      parsePageAudience({ audience: 'SIGNED_IN', customerType: 'COMPANY', priceListIds: [LIST] })
    ).toEqual({
      kind: 'restricted',
      audience: { audience: 'SIGNED_IN', customerType: 'COMPANY', priceListIds: [LIST] },
    });
  });

  it('calls anything else invalid, so the build leaves the page out', () => {
    for (const value of [
      'SIGNED_IN',
      {},
      { audience: 'MEMBERS' },
      { audience: 'SIGNED_IN', extra: true },
      { audience: 'SIGNED_OUT', customerType: 'COMPANY' },
      { audience: 'SIGNED_IN', customerType: 'PERSON' },
      { audience: 'SIGNED_IN', priceListIds: ['nope'] },
      { audience: 'SIGNED_IN', priceListIds: [LIST, LIST] },
      { audience: 'EVERYONE', priceListIds: [LIST] },
    ]) {
      expect(parsePageAudience(value), JSON.stringify(value)).toEqual({ kind: 'invalid' });
    }
  });
});

describe('createAudiencesCollector', () => {
  it('writes the protected addresses sorted, and an empty file for a build with none', () => {
    const dir = mkdtempSync(join(tmpdir(), 'eldra-audiences-'));
    const audiences = createAudiencesCollector();
    audiences.write(dir);
    expect(JSON.parse(readFileSync(join(dir, AUDIENCES_PATH), 'utf8'))).toEqual({
      version: 1,
      routes: {},
    });
    audiences.add('/members', { audience: 'SIGNED_IN' });
    audiences.add('/en-US/members', { audience: 'SIGNED_IN' });
    audiences.write(dir);
    const file = readFileSync(join(dir, AUDIENCES_PATH), 'utf8');
    expect(file).toBe(
      '{"version":1,"routes":{"/en-US/members":{"audience":"SIGNED_IN"},"/members":{"audience":"SIGNED_IN"}}}\n'
    );
  });
});

describe('the sitemap', () => {
  it('leaves a protected address out', () => {
    const pages = toSitemapPages(
      [{ path: '/about' }, { path: '/members', restricted: true }],
      resolveLocaleRouting(null, undefined)
    );
    expect(pages.flatMap((page) => page.variants.map((variant) => variant.path))).toEqual([
      '/about',
    ]);
  });
});
