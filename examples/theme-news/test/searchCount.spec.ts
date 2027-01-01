// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { h, ref } from 'vue';
import { SEARCHED, useSearch } from '../app/composables/useSearch';
import { mountOptions } from './support/mountBlock';

const { total } = vi.hoisted(() => ({ total: { value: 0 } }));
vi.mock(import('../app/composables/useNews'), async (original) => ({
  ...(await original()),
  useStories: () => ({ stories: ref([]), total: ref(total.value), pending: ref(false) }) as never,
}));

it.each([
  ['en-US', 'older', 0, 'See all results'],
  ['en-US', 'older', 2, 'See all results'],
  ['en-US', 'older', 3, 'More than 2 stories found'],
  ['is-IS', 'older', 2, 'Sjá allar niðurstöður'],
  ['is-IS', 'older', 12, 'Fleiri en 11 fréttir fundust'],
  ['is-IS', 'older', 22, 'Fleiri en 21 frétt fundust'],
  ['en-US', 'every', 1, '1 story found'],
  ['is-IS', 'every', 11, '11 fréttir fundust'],
  ['is-IS', 'every', 21, '21 frétt fannst'],
])(
  'says what the search knows, in %s with %s story read and %i found',
  (locale, read, count, words) => {
    total.value = read === 'older' ? SEARCHED + 1 : SEARCHED;
    let said = '';
    const Reads = {
      setup() {
        said = useSearch('').countOf(count);
        return () => h('p');
      },
    };
    mount(Reads, {
      global: mountOptions({ entry: { id: 'a', data: {} } }, { locale }).global as never,
    });
    expect(said).toBe(words);
  }
);
