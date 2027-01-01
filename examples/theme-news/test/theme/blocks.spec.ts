// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import type { Component } from 'vue';
import { describe, expect, it } from 'vitest';
import { axe } from '../support/axe';
import { inLook, themeLooks } from '../support/looks';
import { mountOptions } from '../support/mountBlock';

/**
 * Every block of this theme, as an author has just inserted it, as its preview shows it and in every
 * option it offers, in each language and look: it draws, and axe finds nothing. What a block does, above all
 * its keyboard, is its own spec's to say (`blocks/<apiId>/__tests__/`).
 */
interface Field {
  fieldId: string;
  type: string;
  metadata?: { options?: Array<string | { value: string }> };
}

const components = import.meta.glob<Component>('../../blocks/*/Block.vue', {
  eager: true,
  import: 'default',
});
const json = <T>(files: Record<string, T>, apiId: string): T | undefined =>
  Object.entries(files).find(([path]) => path.split('/').at(-2) === apiId)?.[1];
const declared = import.meta.glob<{ fields: Field[] }>('../../blocks/*/block.json', {
  eager: true,
  import: 'default',
});
const mocks = import.meta.glob<Record<string, unknown>>('../../blocks/*/mock.json', {
  eager: true,
  import: 'default',
});
const previews = import.meta.glob<Record<string, unknown>>('../../blocks/*/preview.json', {
  eager: true,
  import: 'default',
});

const blocks = Object.entries(components).map(([path, component]) => {
  const apiId = path.split('/').at(-2)!;
  const mock = json(mocks, apiId)!;
  const shown = { ...mock, ...json(previews, apiId) };
  const options = json(declared, apiId)!.fields.flatMap((field) =>
    field.type !== 'select'
      ? []
      : (field.metadata?.options ?? []).map((option) => {
          const value = typeof option === 'string' ? option : option.value;
          return [`${field.fieldId}: ${value}`, { ...shown, [field.fieldId]: value }] as const;
        })
  );
  return {
    apiId,
    component,
    shapes: [['as inserted', mock], ['as its preview', shown], ...options] as const,
  };
});

const cases = themeLooks.flatMap((look) =>
  ['en-US', 'is-IS'].map((locale) => [`${locale}${inLook(look)}`, locale, look] as const)
);

describe.each(blocks)('$apiId', ({ apiId, component, shapes }) => {
  describe.each(shapes)('%s', (_name, data) => {
    it.each(cases)('has no axe violation in %s', async (_case, locale, look) => {
      const wrapper = mount(component, {
        ...mountOptions({ entry: { id: apiId, data } }, { locale, look }),
        attachTo: document.body,
      });
      try {
        expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
      } finally {
        wrapper.unmount();
      }
    });
  });
});
