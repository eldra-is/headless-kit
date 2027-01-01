// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium, type Browser } from '@playwright/test';
import { compile } from '@tailwindcss/node';
import { flushPromises, mount } from '@vue/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import FormBlock from '../blocks/form/Block.vue';
import formMock from '../blocks/form/mock.json';
import NewsletterBlock from '../blocks/newsletter/Block.vue';
import newsletterMock from '../blocks/newsletter/mock.json';
import newsletterPreview from '../blocks/newsletter/preview.json';
import ProductDetailBlock from '../blocks/product-detail/Block.vue';
import productDetailMock from '../blocks/product-detail/mock.json';
import VideoEmbedBlock from '../blocks/video-embed/Block.vue';
import videoEmbedMock from '../blocks/video-embed/mock.json';
import tokens from '../tokens.json';
import { mountOptions } from './support/mountBlock';

/**
 * What only a browser can measure, in the theme's own colours: that a block's text can be read on every
 * ground its author may give it, and that what a control shows is in its name.
 */
const assetsDir = `${join(import.meta.dirname, '../app/assets')}/`;
/** What is read of the axe these tests put into the page: the package is a dependency of `vitest-axe`. */
interface Axe {
  run(
    within: string,
    options: { runOnly: string[] }
  ): Promise<{
    violations: Array<{
      nodes: Array<{ html: string; target: unknown[]; any: Array<{ message: string }> }>;
    }>;
  }>;
}
const axe = readFileSync(
  createRequire(createRequire(import.meta.url).resolve('vitest-axe')).resolve('axe-core'),
  'utf8'
);
const colours = Object.entries(tokens.colors)
  .map(([id, { value }]) => `--eldra-color-${id}: ${value};`)
  .join('');

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
}, 60_000);
afterAll(() => browser?.close());

async function findings(
  block: typeof FormBlock | typeof NewsletterBlock | typeof ProductDetailBlock,
  data: Record<string, unknown>,
  rule: string
): Promise<string[]> {
  const wrapper = mount(block, mountOptions({ entry: { id: 'measured', data } }) as never);
  await flushPromises();
  const html = wrapper.html();
  wrapper.unmount();
  const compiler = await compile(readFileSync(`${assetsDir}main.css`, 'utf8'), {
    base: assetsDir,
    onDependency() {},
  });
  const css = compiler.build(
    [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) =>
      match[1]!.replaceAll('&amp;', '&').split(/\s+/)
    )
  );
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.route('**', (route) => route.abort());
    await page.setContent(
      `<html lang="en"><style>${css} :root { ${colours} }</style><main>${html}</main></html>`,
      { waitUntil: 'domcontentloaded' }
    );
    await page.evaluate(axe);
    return await page.evaluate(async (only) => {
      const { violations } = await (globalThis as unknown as { axe: Axe }).axe.run('main', {
        runOnly: [only],
      });
      return violations.flatMap(({ nodes }) =>
        nodes.map((node) => {
          const element = document.querySelector(String(node.target[0]))!;
          return `“${element.textContent!.trim()}”: ${node.any[0]?.message}`;
        })
      );
    }, rule);
  } finally {
    await page.close();
  }
}

describe.each(['none', 'surface', 'surface-strong', 'primary', 'accent'])(
  'on a section in %s',
  (sectionBackground) => {
    it('every text of the form can be read', async () => {
      expect(
        await findings(FormBlock, { ...formMock, sectionBackground }, 'color-contrast')
      ).toEqual([]);
    }, 60_000);

    it.each([
      ['centered', newsletterMock],
      ['split', newsletterMock],
      ['split', { ...newsletterMock, ...newsletterPreview }],
    ])(
      'every text of the newsletter can be read, %s',
      async (variant, data) => {
        expect(
          await findings(NewsletterBlock, { ...data, variant, sectionBackground }, 'color-contrast')
        ).toEqual([]);
      },
      60_000
    );
  }
);

describe('the name of a control holds what it shows', () => {
  it.each([
    ['the rating that leads to the reviews', ProductDetailBlock, productDetailMock],
    ['the play button', VideoEmbedBlock, videoEmbedMock],
  ])(
    '%s',
    async (_name, block, data) => {
      expect(
        await findings(block as typeof FormBlock, data, 'label-content-name-mismatch')
      ).toEqual([]);
    },
    60_000
  );
});
