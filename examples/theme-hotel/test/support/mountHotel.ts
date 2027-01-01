import { mount, type VueWrapper } from '@vue/test-utils';
import type { EntryDoc } from '@eldrajs/theme-core';
import { createStaticPublishedPages, PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { CURRENCY_KEY } from '@eldrajs/ui';
import type { Component } from 'vue';
import { mountOptions } from './mountBlock';

/** A published page that holds one block. */
export const pageWith = (
  slug: string,
  schemaApiId: string,
  data: Record<string, unknown>
): EntryDoc => ({
  id: slug,
  publishedAt: '2027-01-01T00:00:00Z',
  data: { title: slug, slug, blocks: [{ id: `${slug}-block`, schemaApiId, data }] },
});

export const room = (slug: string, name: string, position?: number, more = {}): EntryDoc =>
  pageWith(slug, 'room', { name, position, guests: 'Sleeps 2', size: '20 m²', ...more });

/** A block as a page shows it, attached so that focus is real. */
export function mountHotel(
  block: Component,
  data: Record<string, unknown>,
  options: {
    pages?: EntryDoc[];
    currentPath?: string;
    currency?: string;
    locale?: string;
    editing?: boolean;
    locales?: NonNullable<Parameters<typeof mountOptions>[1]>['locales'];
  } = {}
): VueWrapper {
  const { props, global } = mountOptions({ entry: { id: 'block', data } }, options);
  if (options.currency) global.provide[CURRENCY_KEY] = options.currency;
  if (options.pages) {
    global.provide[PUBLISHED_PAGES_KEY] = createStaticPublishedPages(
      options.pages,
      options.currentPath
    );
  }
  if (options.editing) {
    for (const key of Object.getOwnPropertySymbols(global.provide)) {
      const context = global.provide[key] as { preview?: { active: boolean; mode?: string } };
      if (context?.preview) Object.assign(context.preview, { active: true, mode: 'edit' });
    }
  }
  return mount(block, { props, global, attachTo: document.body } as never);
}

export const textsOf = (wrapper: VueWrapper, selector: string): string[] =>
  wrapper.findAll(selector).map((element) => element.text().replace(/\s+/g, ' '));
