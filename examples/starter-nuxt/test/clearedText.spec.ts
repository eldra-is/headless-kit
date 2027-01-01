// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { encodeStega, stripStega } from '@eldrajs/theme-core/stega';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import { ELDRA_KEY, type EldraContext } from '@eldrajs/theme-vue';
import manifest from '../.eldra/manifest.json';
import { mountOptions } from './support/mountBlock';

/**
 * A text cleared in the builder still carries the preview's invisible payload. Every block must draw
 * it exactly as a field that is empty: the same hint, and no empty heading or quote.
 */
const blockModules = import.meta.glob<{ default: Component }>('../blocks/*/Block.vue', {
  eager: true,
});

function html(apiId: string, data: Record<string, unknown>): string {
  const Block = blockModules[`../blocks/${apiId}/Block.vue`]!.default;
  const options = mountOptions({ entry: { id: 'entry', data } });
  const context = options.global.provide[ELDRA_KEY] as EldraContext;
  context.preview.active = true;
  context.preview.mode = 'edit';
  const wrapper = mount(Block, options);
  const drawn = stripStega(wrapper.html()).replace(/v-\d+(-\d+)*/g, 'id');
  wrapper.unmount();
  return drawn;
}

const cases = manifest.blocks.flatMap((block) =>
  block.fields
    .filter((field) => field.type === 'string' || field.type === 'text')
    .map((field) => [block.apiId, field.fieldId, block.mock as Record<string, unknown>] as const)
);

describe('a text cleared in the builder', () => {
  it.each(cases)('%s: %s is drawn as empty', (apiId, fieldId, mock) => {
    const cleared = encodeStega('', { entryId: 'entry', fieldPath: fieldId, locale: null });
    expect(html(apiId, { ...mock, [fieldId]: cleared })).toBe(
      html(apiId, { ...mock, [fieldId]: '' })
    );
  });
});
