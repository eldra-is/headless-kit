// @vitest-environment jsdom
import { PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { CURRENCY_KEY } from '@eldrajs/ui';
import { mount } from '@vue/test-utils';
import { nextTick, type Component } from 'vue';
import { describe, expect, it } from 'vitest';
import Article from '../../blocks/article/Block.vue';
import FrontPage from '../../blocks/front-page/Block.vue';
import Search from '../../blocks/search/Block.vue';
import StoryList from '../../blocks/story-list/Block.vue';
import { PAGE_KEY } from '../../app/news/keys';
import { demoPagesSource } from '../../stories/support/demoProvides';
import { mountOptions } from '../support/mountBlock';

/** A site where every story has a price in its headline and its standfirst. */
const priced = demoPagesSource(() =>
  Array.from({ length: 8 }, (_, at) => ({
    id: `swim-${at}`,
    publishedAt: new Date(Date.UTC(2027, 0, 14 - at)).toISOString(),
    data: {
      title: 'Swimming',
      slug: `swim-${at}`,
      blocks: [
        {
          id: `swim-${at}-article`,
          schemaApiId: 'article',
          data: {
            section: 'town',
            headline: 'A swim costs ⟦price#a1b ISK=1200 EUR=800⟧ now',
            standfirst: 'It was ⟦price#a1c ISK=1100 EUR=700⟧ before.',
          },
        },
      ],
    },
  }))
);

async function text(block: Component, data: Record<string, unknown>, currency?: string) {
  const { props, global } = mountOptions({ entry: { id: 'x', data } });
  Object.assign(global.provide, {
    [PUBLISHED_PAGES_KEY]: priced,
    [CURRENCY_KEY]: currency,
    [PAGE_KEY]: {
      siteName: '',
      title: '',
      publishedAt: null,
      path: '/',
      section: null,
      query: 'swim',
    },
  });
  const wrapper = mount(block, { props, global } as never);
  await nextTick();
  await nextTick();
  const drawn = wrapper.text();
  wrapper.unmount();
  return drawn;
}

describe('a price in a headline', () => {
  it.each<[string, Component, Record<string, unknown>]>([
    ['on the front page', FrontPage, {}],
    ['in a list', StoryList, { variant: 'section', section: 'town' }],
    ['in the search', Search, {}],
    ['under another article', Article, { section: 'town', headline: 'Another' }],
  ])('is written out %s', async (_place, block, data) => {
    const drawn = await text(block, data, 'EUR');
    expect(drawn).toMatch(/A swim costs €\s?8(\.00)? now/);
    expect(drawn).not.toContain('⟦');
    // With no amount to write, the sentence goes and the title of the page stands in for it.
    const without = await text(block, data);
    expect(without).toContain('Swimming');
    expect(without).not.toContain('⟦');
  });
});
