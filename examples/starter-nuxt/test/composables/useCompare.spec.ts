// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { computed, defineComponent, h, ref, type Ref } from 'vue';
import { COMPARED_KEY, useCompare, type Compare } from '../../app/composables/useCompare';
import { createDemoStorefront } from '../../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontResult } from '../../app/storefront/types';

const one = (handle: string) => ({ handle, title: handle, image: null });
const departments: Record<string, string> = { mug: '/home', bowl: '/home', sock: '/clothes' };

it('keeps products of one department, from two presses at once too, and says what stands in the way', async () => {
  const source = createDemoStorefront();
  source.catalog.product = (handle: Ref<string | null>) =>
    ({
      data: computed(() =>
        handle.value === null
          ? null
          : {
              handle: handle.value,
              categoryTrail: [{ label: '', href: departments[handle.value] }],
            }
      ),
      loading: ref(false),
      error: ref(null),
    }) as unknown as StorefrontResult<never>;
  let compare!: Compare;
  mount(
    defineComponent(() => {
      compare = useCompare();
      return () => h('p');
    }),
    { global: { provide: { [STOREFRONT_KEY]: source } } }
  );
  await flushPromises();
  await Promise.all([compare.toggle(one('mug')), compare.toggle(one('bowl'))]);
  expect(compare.handles.value).toEqual(['mug', 'bowl']);
  expect(JSON.parse(localStorage.getItem(COMPARED_KEY)!)).toHaveLength(2);

  await compare.toggle(one('sock'));
  expect(compare.problem.value).toMatchObject({
    kind: 'other-department',
    product: { handle: 'sock' },
  });
  compare.startOver();
  expect(compare.handles.value).toEqual(['sock']);
  await compare.toggle(one('sock'));
  expect(compare.handles.value).toEqual([]);
});
