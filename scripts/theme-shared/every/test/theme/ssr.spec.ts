import type { Component } from 'vue';
import { describe, expect, it } from 'vitest';
import type { PageFixture } from '../../stories/support/pageBlocks';
import { renderBlockToString, renderPageToString } from '../support/renderSsr';

// The site is built on a server, where there is no window and no document: this spec runs in Node, so a
// block that reaches for either outside a mounted hook fails here and not in the build.
const components = import.meta.glob<Component>('../../blocks/*/Block.vue', {
  eager: true,
  import: 'default',
});
const mocks = import.meta.glob<Record<string, unknown>>('../../blocks/*/mock.json', {
  eager: true,
  import: 'default',
});
const pages = import.meta.glob<PageFixture>('../../pages/*.page.json', {
  eager: true,
  import: 'default',
});
const nameOf = (path: string): string => path.split('/').at(-2)!;

describe('in the build', () => {
  it('there is no window and no document', () => {
    expect([typeof window, typeof document]).toEqual(['undefined', 'undefined']);
  });

  it.each(
    Object.entries(components).map(([path, component]) => [nameOf(path), component] as const)
  )('the %s block draws as it is inserted and with nothing in it', async (apiId, component) => {
    const mock = Object.entries(mocks).find(([path]) => nameOf(path) === apiId)![1];
    await expect(renderBlockToString(component, { id: apiId, data: mock })).resolves.not.toBe('');
    await renderBlockToString(component, { id: apiId, data: {} });
  });

  it.each(Object.entries(pages))('%s draws whole', async (_path, page) => {
    expect(await renderPageToString(page)).toContain('<main id="main"');
  });
});
