// In Node on purpose: this is what the build writes (`support/renderSsr.ts`).
import { Price } from '@eldrajs/ui';
import { createSSRApp, h, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import type { PageFixture } from '../stories/support/pageBlocks';
import { blocksInParagraphs } from './support/paragraphs';
import { renderBlockToString, renderPageToString } from './support/renderSsr';

type Data = Record<string, unknown>;
interface BlockJson {
  fields: Array<{
    fieldId: string;
    type: string;
    metadata?: { options?: Array<string | { value: string }> };
  }>;
}
const components = import.meta.glob<Component>('../blocks/*/Block.vue', {
  eager: true,
  import: 'default',
});
const schemas = import.meta.glob<BlockJson>('../blocks/*/block.json', {
  eager: true,
  import: 'default',
});
const mocks = import.meta.glob<Data>('../blocks/*/mock.json', { eager: true, import: 'default' });
const previews = import.meta.glob<Data>('../blocks/*/preview.json', {
  eager: true,
  import: 'default',
});
const pages = import.meta.glob<PageFixture>('../pages/*.page.json', {
  eager: true,
  import: 'default',
});

const cases = Object.entries(components).map(([path, component]) => {
  const dir = path.replace('Block.vue', '');
  const mock = mocks[`${dir}mock.json`] ?? {};
  const shown = { ...mock, ...previews[`${dir}preview.json`] };
  const options = (schemas[`${dir}block.json`]?.fields ?? [])
    .filter(({ type }) => type === 'select')
    .flatMap(({ fieldId, metadata }) =>
      (metadata?.options ?? []).map((option) => ({
        ...shown,
        [fieldId]: typeof option === 'string' ? option : option.value,
      }))
    );
  return [dir.split('/').at(-2)!, component, [mock, shown, ...options] as Data[]] as const;
});

describe('what the build writes has no block markup in a paragraph', () => {
  it.each(cases)('the %s block, in every option', async (apiId, component, all) => {
    const found = new Set<string>();
    for (const data of all) {
      const html = await renderBlockToString(component, { id: apiId, data });
      for (const one of blocksInParagraphs(html)) found.add(one);
    }
    expect([...found]).toEqual([]);
  });

  it.each(Object.entries(pages))('%s', async (_path, page) => {
    expect(blocksInParagraphs(await renderPageToString(page))).toEqual([]);
  });
});

describe('blocksInParagraphs', () => {
  const drawn = (tag: string) =>
    renderToString(
      createSSRApp(() =>
        h(tag, ['From ', h(Price, { price: 1000, currency: 'ISK', locale: 'is-IS' })])
      )
    );

  it('finds a price in a paragraph, and none in a div', async () => {
    expect(await drawn('p').then(blocksInParagraphs)).toEqual([
      expect.stringMatching(/^<p .*data-part="root".* in <p>$/),
    ]);
    expect(await drawn('div').then(blocksInParagraphs)).toEqual([]);
  });

  it.each([
    ['<p>One</p><p>Two</p><div><p>Three</p></div>', 0],
    ['<p>One<br>two <img alt="a > b"> <span><svg><path d="M0"/></svg></span></p><ul></ul>', 0],
    ['<p><button><div>In a button</div></button></p>', 0],
    ['<p><!--<div>--><span title="<div>">x</span></p>', 0],
    ['<p><span><ul><li>x</li></ul></span></p>', 2],
  ])('%s: %i', (html, count) => {
    expect(blocksInParagraphs(html)).toHaveLength(count);
  });
});
