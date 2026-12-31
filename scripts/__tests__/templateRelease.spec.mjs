import { describe, expect, it } from 'vitest';
import { checkRelease, previousRelease } from '../lib/templateRelease.mjs';

const NAME = '@eldrajs/template-northwind';
const npm =
  (versions, extra = {}) =>
  async () =>
    Response.json({
      name: NAME,
      versions: Object.fromEntries(
        versions.map((version) => [version, { dist: { integrity: 'sha512-x' }, ...extra }])
      ),
    });
const status = (code) => async () => new Response('', { status: code });

describe('previousRelease', () => {
  it('takes the newest version before a patch in its own line, by number', async () => {
    const request = npm(['1.2.0', '1.2.9', '1.2.10', '1.2.12', '1.3.4', '2.0.0', '1.1.9']);
    expect((await previousRelease(NAME, '1.2.11', request)).previous.version).toBe('1.2.10');
  });

  it('takes a withdrawn version too: shops may be on it', async () => {
    const request = npm(['1.0.0', '1.0.1'], { deprecated: 'broken' });
    expect((await previousRelease(NAME, '1.0.2', request)).previous.version).toBe('1.0.1');
  });

  it.each([
    ['nothing was ever published', '1.0.0', status(404), /never published/],
    ['only the placeholder was', '1.0.1', npm(['0.0.0']), /never published/],
    ['it is a minor version', '1.1.0', npm(['1.0.0']), /no patch/],
    ['its line is new', '1.1.1', npm(['1.0.0']), /1\.1 has no version before 1\.1\.1/],
  ])('says there is nothing to compare when %s', async (_name, version, request, reason) => {
    expect(await previousRelease(NAME, version, request)).toEqual({
      previous: null,
      reason: expect.stringMatching(reason),
    });
  });

  it.each([
    ['is out of reach', () => Promise.reject(new TypeError('fetch failed'))],
    ['answers an error', status(500)],
    ['refuses', status(401)],
  ])('fails when npm %s, whatever the version', async (_name, request) => {
    for (const version of ['1.0.0', '1.0.1']) {
      await expect(previousRelease(NAME, version, request)).rejects.toThrow(/npm/);
      await expect(
        checkRelease({ pkg: { name: NAME, version }, request, tarball: () => '' })
      ).rejects.toThrow(/npm/);
    }
  });

  it('fails when the earlier version cannot be proven to be the published one', async () => {
    const pkg = { name: NAME, version: '1.0.1' };
    await expect(checkRelease({ pkg, request: npm(['1.0.0']), tarball: () => '' })).rejects.toThrow(
      /no sha512/
    );
  });
});
