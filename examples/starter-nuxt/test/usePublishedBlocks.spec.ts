// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { createStaticPublishedPages, PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { usePublishedBlocks } from '../app/composables/usePublishedBlocks';
import { mountOptions } from './support/mountBlock';

const pages = [
  {
    id: 'page-1',
    data: {
      title: 'Offer',
      slug: 'offer',
      blocks: [
        {
          id: 'hero-1',
          schemaApiId: 'hero',
          data: { heading: 'Rooms from ⟦price#a3f USD=12000⟧ a night', align: 'left' },
        },
      ],
    },
  },
];

const List = defineComponent({
  setup() {
    const rooms = usePublishedBlocks({ block: 'hero' });
    return () =>
      h(
        'ul',
        rooms.value.map((page) => h('li', `${page.path} ${page.data.heading}`))
      );
  },
});

describe('usePublishedBlocks', () => {
  it("writes another page's prices in the shopper's currency", () => {
    const { global } = mountOptions({ entry: { id: 'x', data: {} } });
    const wrapper = mount(List, {
      global: {
        ...global,
        provide: { ...global.provide, [PUBLISHED_PAGES_KEY]: createStaticPublishedPages(pages) },
      },
    });
    expect(wrapper.get('li').text()).toBe('/offer Rooms from $120.00 a night');
  });
});
