import { PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { defineComponent, h, inject, provide, type Component, type PropType } from 'vue';
import { useI18n } from 'vue-i18n';
import { CURRENT_PAGE_KEY } from '../../app/composables/useCurrentPage';
import { PAGE_KEY } from '../../app/news/keys';
import { toSection } from '../../app/news/sections';
import { demoPagesSource, SITE_KEY } from './demoProvides';
import { fixtures, inLocale } from './newsSite';

const modules = (
  import.meta as unknown as {
    glob: (path: string, options: object) => Record<string, Component>;
  }
).glob('../../blocks/*/Block.vue', { eager: true, import: 'default' });

interface Entry {
  id: string;
  data: Record<string, unknown>;
}

/** A block of a sample page, told of the page it stands on as `app/pages/[...slug].vue` tells it. */
const onItsPage = (block: Component): Component =>
  defineComponent({
    name: 'SampleBlock',
    props: { entry: { type: Object as PropType<Entry>, required: true } },
    setup(props) {
      const { locale } = useI18n();
      const fixture = fixtures.find(({ blocks }) => blocks.some(({ id }) => id === props.entry.id));
      if (fixture !== undefined) {
        const path = fixture.page === undefined ? '/' : `/${fixture.page.slug}`;
        provide(PAGE_KEY, {
          siteName: 'Steinsnar',
          section: toSection(fixture.blocks.find(({ apiId }) => apiId === 'article')?.data.section),
        });
        provide(CURRENT_PAGE_KEY, {
          title: fixture.title,
          publishedAt: fixture.publishedAt ?? null,
          path,
          search: '',
        });
        provide(PUBLISHED_PAGES_KEY, demoPagesSource(inject(SITE_KEY, undefined), path));
      }
      return () =>
        h(block, {
          entry: { id: props.entry.id, data: inLocale(props.entry.data, locale.value) },
        });
    },
  });

/** Every block of this theme by its `apiId`, for the sample pages in stories and tests. */
export const pageBlockComponents: Record<string, Component> = Object.fromEntries(
  Object.entries(modules).map(([path, component]) => [
    path.split('/').at(-2)!,
    onItsPage(component),
  ])
);
