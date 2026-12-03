// @vitest-environment jsdom
/**
 * A prerendered page hydrates at the path it was rendered for (`renderedPathPlugin.ts`, WS-1720):
 * a trailing slash the host added to the address is taken off again before Nuxt's router reads it,
 * so a catch-all page has the same route params in the browser as on the server.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (plugin: unknown) => plugin,
}));

const { default: plugin, renderedAddress } = await import('../src/runtime/renderedPathPlugin');

const at = (pathname: string, search = '', hash = '') => ({ pathname, search, hash });

describe('renderedAddress', () => {
  it('takes off the trailing slash a host added, keeping the query and the hash', () => {
    expect(renderedAddress('/about', at('/about/'))).toBe('/about');
    expect(renderedAddress('/products/mug', at('/products/mug/', '?v=2', '#reviews'))).toBe(
      '/products/mug?v=2#reviews'
    );
    expect(renderedAddress('/about?x=1', at('/about/'))).toBe('/about');
  });

  it('leaves an address that is already the rendered path, the home page and another page alone', () => {
    expect(renderedAddress('/about', at('/about'))).toBeUndefined();
    expect(renderedAddress('/', at('/'))).toBeUndefined();
    expect(renderedAddress('/404', at('/draft/'))).toBeUndefined();
    expect(renderedAddress('/about', at('/about//'))).toBeUndefined();
  });

  it('works under a non-root baseURL, and leaves a hash-mode router and a missing path alone', () => {
    expect(renderedAddress('/about', at('/shop/about/'), '/shop/')).toBe('/shop/about');
    expect(renderedAddress('/about', at('/about/'), '/#/')).toBeUndefined();
    expect(renderedAddress(undefined, at('/about/'))).toBeUndefined();
    expect(renderedAddress('', at('/about/'))).toBeUndefined();
  });
});

describe('the plugin', () => {
  type App = {
    payload: { path?: string; prerenderedAt?: number };
    $config: { app: { baseURL: string } };
  };
  const run = (app: App): void => (plugin as unknown as { setup: (app: App) => void }).setup(app);
  const app = (path: string, prerendered = true): App => ({
    payload: { path, ...(prerendered ? { prerenderedAt: 1 } : {}) },
    $config: { app: { baseURL: '/' } },
  });

  beforeEach(() => {
    window.history.replaceState({ position: 3 }, '', '/about/?q=1#top');
  });

  it('puts the rendered path in the address, keeping the history state', () => {
    run(app('/about'));
    expect(window.location.pathname).toBe('/about');
    expect(window.location.search).toBe('?q=1');
    expect(window.location.hash).toBe('#top');
    expect(window.history.state).toEqual({ position: 3 });
  });

  it('changes nothing on a page that was not prerendered', () => {
    run(app('/about', false));
    expect(window.location.pathname).toBe('/about/');
  });
});
