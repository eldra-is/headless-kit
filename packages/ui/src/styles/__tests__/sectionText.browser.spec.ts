// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, type Browser } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSSRApp, h, type VNode } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Checkbox from '../../components/checkbox/Checkbox.vue';
import CheckboxGroup from '../../components/checkbox/CheckboxGroup.vue';
import Dialog from '../../components/dialog/Dialog.vue';
import FieldWrapper from '../../components/field-wrapper/FieldWrapper.vue';
import FormLayout from '../../components/form-layout/FormLayout.vue';
import Input from '../../components/input/Input.vue';
import Radio from '../../components/radio/Radio.vue';
import RadioGroup from '../../components/radio/RadioGroup.vue';
import Rating from '../../components/rating/Rating.vue';
import Section from '../../components/section/Section.vue';
import Switch from '../../components/switch/Switch.vue';
import { classCandidates, compileKitCss } from '../../test/kitCss';

/** Every text of a form can be read on a coloured section, in the package's own colours. */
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
const options = [
  { value: 'a', label: 'A choice', hint: 'About it', meta: '1.000' },
  { value: 'b', label: 'Another', disabled: true },
];
const TEXTS: Record<string, () => VNode> = {
  'an optional field': () =>
    h(FieldWrapper, { label: 'Order number', optional: true, help: 'On your receipt' }, () =>
      h(Input)
    ),
  'a field with a counter and an error': () =>
    h(
      FieldWrapper,
      { label: 'Message', required: true, error: 'Write something', count: 3, maxLength: 10 },
      () => h(Input)
    ),
  'a checkbox': () => h(Checkbox, { hint: 'Once a month' }, () => 'Send me news'),
  'a checkbox group': () => h(CheckboxGroup, { legend: 'Topics', error: 'Choose one', options }),
  'a switch': () => h(Switch, { description: 'Once a month' }, () => 'Send me news'),
  'a radio': () => h(Radio, { value: 'a', hint: 'About it' }, () => 'A choice'),
  'a radio group': () => h(RadioGroup, { legend: 'Delivery', help: 'Choose one', options }),
  'a radio group of cards': () =>
    h(RadioGroup, { legend: 'Delivery', layout: 'cards', options, modelValue: 'a' }),
  'a form’s heading': () => h(FormLayout, { heading: 'Write to us' }, () => h(Input)),
  'a linked rating': () => h(Rating, { value: 4.5, count: 126, href: '#reviews' }),
};

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
}, 60_000);
afterAll(() => browser?.close());

async function unreadable(background: 'primary' | 'accent', content: () => VNode) {
  const html = await renderToString(
    createSSRApp(() => h(Section, { background, ariaLabel: 'Form' }, content))
  );
  const css = await compileKitCss(classCandidates(html));
  const page = await browser.newPage();
  try {
    await page.setContent(`<html lang="en"><style>${css}</style><main>${html}</main></html>`);
    await page.evaluate(axe);
    return await page.evaluate(async () => {
      const { violations } = await (globalThis as unknown as { axe: Axe }).axe.run('main', {
        runOnly: ['color-contrast'],
      });
      return violations.flatMap(({ nodes }) =>
        nodes.map((node) => `${node.html.slice(0, 60)}: ${node.any[0]?.message}`)
      );
    });
  } finally {
    await page.close();
  }
}

describe.each(['primary', 'accent'] as const)('on a section in %s', (background) => {
  it.each(Object.entries(TEXTS))('%s can be read', async (_name, content) => {
    expect(await unreadable(background, content)).toEqual([]);
  });

  it('what opens over the section is not of the section', async () => {
    const html = await renderToString(
      createSSRApp(() =>
        h(Section, { background }, () =>
          h(Dialog, { modelValue: true, title: 'Tell me' }, () =>
            h(FieldWrapper, { label: 'Email', optional: true }, () => h(Input))
          )
        )
      )
    );
    const css = await compileKitCss(classCandidates(html));
    const page = await browser.newPage();
    await page.setContent(`<style>${css}</style>${html}`);
    const colours = await page.evaluate(() => {
      const of = (element: Element) => getComputedStyle(element).color;
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = 'var(--eldra-color-text)';
      return [of(document.querySelector('[data-part="label"]')!), of(probe)];
    });
    await page.close();
    expect(colours[0]).toBe(colours[1]);
  });
});
