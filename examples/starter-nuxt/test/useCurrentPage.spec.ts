// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import {
  provideCurrentPage,
  useCurrentPage,
  type CurrentPage,
} from '../app/composables/useCurrentPage';

function pageSeen(parts: {
  page?: Record<string, unknown> | null;
  entry?: Record<string, unknown>;
  path?: string;
  home?: string;
  search?: string;
}): CurrentPage {
  let seen: CurrentPage | undefined;
  const Block = defineComponent({
    setup() {
      const page = useCurrentPage();
      seen = { ...page };
      return () => h('p', page.title);
    },
  });
  mount(
    defineComponent({
      setup() {
        provideCurrentPage({
          page: ref((parts.page ?? null) as never),
          entry: ref(parts.entry === undefined ? null : { data: parts.entry }),
          path: () => parts.path ?? '/',
          home: () => parts.home ?? '/',
          search: () => parts.search ?? '',
        });
        return () => h(Block);
      },
    })
  );
  return seen!;
}

describe('useCurrentPage', () => {
  const room = { id: '1', data: { title: ' Sea room ' }, publishedAt: '2027-01-02T10:00:00Z' };

  it('names the page, its address in no language, and when it was published', () => {
    expect(
      pageSeen({ page: room, path: '/is-IS/rooms/sea/', home: '/is-IS', search: '?room=sea' })
    ).toEqual({
      title: 'Sea room',
      path: '/rooms/sea',
      publishedAt: '2027-01-02T10:00:00Z',
      search: '?room=sea',
    });
    expect(pageSeen({ page: room, path: '/is-IS', home: '/is-IS' }).path).toBe('/');
    expect(pageSeen({ page: room, path: '/is-ISland', home: '/is-IS' }).path).toBe('/is-ISland');
  });

  it('is named by what a shared page shows', () => {
    expect(pageSeen({ entry: { title: 'Cream Mug' }, path: '/products/mug' }).title).toBe(
      'Cream Mug'
    );
  });

  it('is empty where nothing provides one', () => {
    let seen: CurrentPage | undefined;
    mount(
      defineComponent({
        setup() {
          seen = useCurrentPage();
          return () => null;
        },
      })
    );
    expect(seen).toEqual({ title: '', path: '/', publishedAt: null, search: '' });
  });
});
