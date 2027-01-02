// @vitest-environment jsdom
import { encodeEntryDataStega, registerBlockFields } from '@eldrajs/theme-core';
import { mount } from '@vue/test-utils';
import { nextTick, type Component } from 'vue';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mountOptions } from '../support/mountBlock';

const modules = import.meta.glob<{ default: Component }>('../../blocks/*/Block.vue', {
  eager: true,
});
const seeds = import.meta.glob<{ default: Record<string, unknown> }>('../../blocks/*/mock.json', {
  eager: true,
});
const schemas = import.meta.glob<{
  default: { fields: Array<{ fieldId: string; type: string; metadata?: Record<string, unknown> }> };
}>('../../blocks/*/block.json', { eager: true });

/** What an editor fills in that a fresh block leaves empty. */
const FILLED: Record<string, Record<string, unknown>> = {
  article: {
    headline: 'The pier floats again',
    section: 'opinion',
    authorName: 'Anna Example',
    authorNote: 'The writer is a captain.',
    publishedAt: '2027-01-14T08:00:00.000Z',
    factsHeading: 'In short',
    facts: [{ label: 'Length', value: '40 m' }],
    correction: 'The pier is 40 metres long.',
    correctedAt: '2027-01-14T10:00:00.000Z',
  },
  team: {
    heading: 'The newsroom',
    people: [
      { name: 'Anna Example', role: 'Editor', email: 'anna@example.com' },
      { name: 'Jon', role: '', email: '' },
    ],
  },
  'contact-panel': { heading: 'Contact', email: 'news@example.com', phone: '+354 555 0100' },
  'tip-form': { heading: 'Send a tip', formKey: 'tip', photoEmail: 'photos@example.com' },
};

/** The blocks as they come from the starter, which has its own test of this. */
const CARRIED = ['image', 'quote'];

const blocks = Object.entries(modules)
  .map(([path, { default: component }]) => {
    const apiId = path.split('/').at(-2)!;
    const seed = seeds[path.replace('Block.vue', 'mock.json')]!.default;
    return { apiId, component, data: { ...seed, ...FILLED[apiId] } };
  })
  .filter(({ apiId }) => !CARRIED.includes(apiId));

beforeAll(() =>
  registerBlockFields(
    Object.fromEntries(
      Object.entries(schemas).map(([path, { default: schema }]) => [
        path.split('/').at(-2)!,
        schema.fields.map(({ fieldId, type, metadata }) => ({ fieldId, type, metadata })),
      ])
    ),
    'news'
  )
);
afterAll(() => registerBlockFields({}, ''));

/** The characters of the payload, which a reader never sees. */
const INVISIBLE = /\u{200B}|\u{200C}|\u{FEFF}/gu;

async function draw(component: Component, data: Record<string, unknown>) {
  const { props, global } = mountOptions({ entry: { id: 'x', data } });
  const wrapper = mount(component, { props, global } as never);
  await nextTick();
  await nextTick();
  const elements = [...wrapper.element.parentElement!.querySelectorAll('*')];
  const drawn = {
    text: wrapper.text().replace(INVISIBLE, '').replace(/\s+/g, ' ').trim(),
    tags: elements.map(({ tagName }) => tagName).join(' '),
    addresses: elements.flatMap((element) =>
      ['id', 'href', 'src', 'datetime', 'name', 'for'].flatMap(
        (name) => element.getAttribute(name) ?? []
      )
    ),
  };
  wrapper.unmount();
  return drawn;
}

/** Every text emptied, as an editor leaves a field after deleting what was in it. */
const emptied = (value: unknown): unknown => {
  if (typeof value === 'string') return '';
  if (Array.isArray(value)) return value.map(emptied);
  if (typeof value !== 'object' || value === null || 'url' in value) return value;
  return Object.fromEntries(Object.entries(value).map(([key, member]) => [key, emptied(member)]));
};

// In the builder's preview every text carries an invisible payload that says which field it is.
describe('a text in the preview of Studio', () => {
  it.each(blocks)('is drawn by $apiId as on the site', async ({ apiId, component, data }) => {
    const preview = encodeEntryDataStega('x', data, 'en-US', apiId);
    expect(await draw(component, preview)).toEqual(await draw(component, data));
  });

  it.each(blocks)('is not drawn by $apiId once emptied', async ({ apiId, component, data }) => {
    const select = new Set(
      schemas[`../../blocks/${apiId}/block.json`]!.default.fields.filter(
        ({ type }) => type === 'select'
      ).map(({ fieldId }) => fieldId)
    );
    const cleared = Object.fromEntries(
      Object.entries(data).map(([id, value]) => [id, select.has(id) ? value : emptied(value)])
    );
    const preview = encodeEntryDataStega('x', cleared, 'en-US', apiId);
    expect(await draw(component, preview)).toEqual(await draw(component, cleared));
  });
});
