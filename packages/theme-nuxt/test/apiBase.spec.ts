import { describe, expect, it } from 'vitest';
import {
  isLoopbackHost,
  parseSameOriginApiEnv,
  resolveApiBase,
  resolveSameOriginApi,
} from '../src/runtime/apiBase';

const GATEWAY = 'https://web.example.test/api';
const SHOP = { origin: 'https://shop.example', hostname: 'shop.example' };

describe('resolveSameOriginApi', () => {
  // A deployed site whose platform does not serve `/_eldra/api` yet must keep reading the gateway.
  it('is off by default', () => {
    expect(resolveSameOriginApi({ option: undefined, env: {} })).toBe(false);
    expect(
      resolveSameOriginApi({ option: undefined, env: { ELDRA_SAME_ORIGIN_API: 'maybe' } })
    ).toBe(false);
  });

  it('is turned on by ELDRA_SAME_ORIGIN_API or the option, the option winning', () => {
    expect(resolveSameOriginApi({ option: undefined, env: { ELDRA_SAME_ORIGIN_API: 'on' } })).toBe(
      true
    );
    expect(resolveSameOriginApi({ option: undefined, env: { ELDRA_SAME_ORIGIN_API: 'off' } })).toBe(
      false
    );
    expect(resolveSameOriginApi({ option: true, env: { ELDRA_SAME_ORIGIN_API: 'off' } })).toBe(
      true
    );
    expect(resolveSameOriginApi({ option: false, env: { ELDRA_SAME_ORIGIN_API: 'on' } })).toBe(
      false
    );
    expect(resolveSameOriginApi({ option: true, env: {} })).toBe(true);
  });

  it('reads an unknown env value as unset', () => {
    expect(parseSameOriginApiEnv('maybe')).toBeUndefined();
    expect(parseSameOriginApiEnv(' TRUE ')).toBe(true);
    expect(parseSameOriginApiEnv('0')).toBe(false);
  });
});

describe('resolveApiBase', () => {
  it('uses the site’s own /_eldra/api in a browser on a deployed site', () => {
    expect(
      resolveApiBase({ gatewayUrl: GATEWAY, sameOriginApi: true, preview: false, location: SHOP })
    ).toEqual({ apiBase: 'https://shop.example/_eldra/api', sameOrigin: true, accounts: true });
  });

  it('has no sign-in on a preview build, whose router passes only the API', () => {
    expect(
      resolveApiBase({ gatewayUrl: GATEWAY, sameOriginApi: true, preview: true, location: SHOP })
    ).toEqual({ apiBase: 'https://shop.example/_eldra/api', sameOrigin: true, accounts: false });
  });

  it('keeps the gateway on the server, when off, and on a loopback host', () => {
    const gateway = { apiBase: GATEWAY, sameOrigin: false, accounts: false };
    expect(
      resolveApiBase({
        gatewayUrl: GATEWAY,
        sameOriginApi: true,
        preview: false,
        location: undefined,
      })
    ).toEqual(gateway);
    expect(
      resolveApiBase({ gatewayUrl: GATEWAY, sameOriginApi: false, preview: false, location: SHOP })
    ).toEqual(gateway);
    expect(
      resolveApiBase({
        gatewayUrl: GATEWAY,
        sameOriginApi: true,
        preview: false,
        location: { origin: 'http://localhost:4173', hostname: 'localhost' },
      })
    ).toEqual(gateway);
    expect(
      resolveApiBase({
        gatewayUrl: GATEWAY,
        sameOriginApi: true,
        preview: false,
        location: { origin: 'null', hostname: '' },
      })
    ).toEqual(gateway);
  });

  it('knows the loopback hosts', () => {
    for (const host of ['localhost', 'shop.localhost', '127.0.0.1', '[::1]']) {
      expect(isLoopbackHost(host)).toBe(true);
    }
    expect(isLoopbackHost('shop.example')).toBe(false);
  });
});
