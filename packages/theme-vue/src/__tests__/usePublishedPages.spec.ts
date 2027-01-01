import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import {
  createStaticPublishedPages,
  PUBLISHED_PAGES_KEY,
  usePublishedPages,
} from '../usePublishedPages';

const article = (slug: string, section: string) => ({
  id: slug,
  data: { slug, title: slug, blocks: [{ id: 'b', schemaApiId: 'article', data: { section } }] },
});
const section = ref('sport');
const List = defineComponent({
  setup() {
    const { items, total, pending } = usePublishedPages<{ section: string }>(() => ({
      block: 'article',
      where: { section: section.value },
    }));
    return () =>
      h('p', `${total.value} ${pending.value} ${items.value.map(({ path }) => path).join(' ')}`);
  },
});

describe('usePublishedPages', () => {
  it('lists what its source has, again when the query changes', async () => {
    const source = createStaticPublishedPages([article('goal', 'sport'), article('play', 'arts')]);
    const wrapper = mount(List, {
      global: { provide: { [PUBLISHED_PAGES_KEY as symbol]: source } },
    });
    expect(wrapper.text()).toBe('1 false /goal');
    section.value = 'arts';
    await nextTick();
    expect(wrapper.text()).toBe('1 false /play');
  });

  it('is an empty list where nothing provides one', () => {
    expect(mount(List).text()).toBe('0 false');
  });
});
