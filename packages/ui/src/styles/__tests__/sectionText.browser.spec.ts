// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSSRApp, h, type VNode } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Button from '../../components/button/Button.vue';
import Checkbox from '../../components/checkbox/Checkbox.vue';
import CheckboxGroup from '../../components/checkbox/CheckboxGroup.vue';
import Dialog from '../../components/dialog/Dialog.vue';
import Drawer from '../../components/drawer/Drawer.vue';
import FieldWrapper from '../../components/field-wrapper/FieldWrapper.vue';
import FormLayout from '../../components/form-layout/FormLayout.vue';
import Input from '../../components/input/Input.vue';
import Radio from '../../components/radio/Radio.vue';
import RadioGroup from '../../components/radio/RadioGroup.vue';
import Rating from '../../components/rating/Rating.vue';
import Section from '../../components/section/Section.vue';
import Switch from '../../components/switch/Switch.vue';
import { classCandidates, compileKitCss } from '../../test/kitCss';

/** What is read of the axe these tests put into the page: the package is a dependency of `vitest-axe`. */
interface Axe {
  run(
    within: string,
    options: { runOnly: string[] }
  ): Promise<Record<'violations' | 'incomplete', AxeResult[]>>;
}
interface AxeResult {
  nodes: Array<{ html: string; any: Array<{ message: string }> }>;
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

type Ground = 'primary' | 'accent';

async function inPage<T>(content: () => VNode, read: (page: Page) => Promise<T>): Promise<T> {
  const html = await renderToString(createSSRApp(content));
  const css = await compileKitCss(classCandidates(html));
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await page.setContent(`<html lang="en"><style>${css}</style><main>${html}</main></html>`);
    await page.evaluate(() => {
      for (const dialog of document.querySelectorAll('dialog')) {
        if (!dialog.open) dialog.showModal();
        for (const animation of document.getAnimations()) animation.finish();
      }
    });
    return await read(page);
  } finally {
    await page.close();
  }
}

/** The texts axe cannot read, and those it could not judge. */
const unreadable = (content: () => VNode) =>
  inPage(content, async (page) => {
    await page.evaluate(axe);
    return page.evaluate(async () => {
      const { violations, incomplete } = await (globalThis as unknown as { axe: Axe }).axe.run(
        'main',
        { runOnly: ['color-contrast'] }
      );
      return [...violations, ...incomplete].flatMap(({ nodes }) =>
        nodes.map((node) => `${node.html.slice(0, 60)}: ${node.any[0]?.message}`)
      );
    });
  });

const section = (background: Ground, content: () => VNode) =>
  h(Section, { background, ariaLabel: 'Form' }, content);
const everyText = () =>
  h(
    'div',
    Object.values(TEXTS).map((text) => text())
  );
const LIGHT = 'background: #ffffff; padding: 1rem;';
/** A card an app drew itself: its own ground and its own text colour, and nothing that says so. */
const unmarkedCard = (content: () => VNode) =>
  h('div', { style: `${LIGHT} color: #1f2937;` }, [content()]);
const panel = () =>
  h('div', [
    h(FieldWrapper, { label: 'Email', optional: true, help: 'For the receipt' }, () => h(Input)),
    h(Button, { variant: 'primary' }, () => 'Send'),
  ]);

describe.each(['primary', 'accent'] as const)('on a section in %s', (background) => {
  it.each(Object.entries(TEXTS))('%s can be read', async (_name, content) => {
    expect(await unreadable(() => section(background, content))).toEqual([]);
  });

  // A rating, a price, a link and a button take the section's colours until a marked card.
  it.each(Object.entries(TEXTS).filter(([name]) => name !== 'a linked rating'))(
    '%s can be read on a light card with its own text colour and no marker',
    async (_name, content) => {
      expect(await unreadable(() => section(background, () => unmarkedCard(content)))).toEqual([]);
    }
  );

  it('the marker is enough for the texts of a form on a card without a text colour', async () => {
    const { 'a linked rating': _rating, ...form } = TEXTS;
    const card = () =>
      h(
        'div',
        { 'data-section': 'none', style: LIGHT },
        Object.values(form).map((text) => text())
      );
    expect(await unreadable(() => section(background, card))).toEqual([]);
  });

  it('everything can be read on a marked card', async () => {
    const card = () =>
      h('div', { 'data-section': 'none', style: `${LIGHT} color: var(--eldra-color-text);` }, [
        everyText(),
        h(Button, { variant: 'primary' }, () => 'Send'),
      ]);
    expect(await unreadable(() => section(background, card))).toEqual([]);
  });

  it('an error takes the place it takes on the page', async () => {
    const field = () =>
      h(FieldWrapper, { label: 'Message', error: 'Write something' }, () => h(Input));
    const height = (content: () => VNode) =>
      inPage(content, (page) =>
        page.evaluate(() => document.querySelector('[data-part="error"]')!.clientHeight)
      );
    expect(await height(() => section(background, field))).toBe(await height(field));
  });

  it.each([
    ['a dialog', Dialog],
    ['a drawer', Drawer],
  ])('a coloured panel in %s over the section is inverted again', async (_name, overlay) => {
    const inOverlay = (content: () => VNode) =>
      section(background, () =>
        h(overlay as typeof Dialog, { modelValue: true, title: 'Tell me' }, { default: content })
      );
    expect(await unreadable(() => inOverlay(panel))).toEqual([]);
    for (const inner of ['primary', 'accent'] as const) {
      expect(await unreadable(() => inOverlay(() => section(inner, panel)))).toEqual([]);
    }
  });

  it('a panel of the other colour can be read', async () => {
    const other = background === 'primary' ? 'accent' : 'primary';
    expect(await unreadable(() => section(background, () => section(other, panel)))).toEqual([]);
  });
});
