import type { StoryObj } from '@storybook/vue3-vite';
import { Link } from '@eldrajs/ui';
import { h, onBeforeUnmount, onMounted, provide } from 'vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { CURRENT_PAGE_KEY, useCurrentPage } from '../../app/composables/useCurrentPage';
import { startReveal } from '../../app/utils/reveal';
import { renderPageFixtureRegions, type PageFixture } from './pageBlocks';

/**
 * A sample page as the site draws it: the skip link of `app/app.vue`, then the page's landmarks, told
 * of its own address. `demoProvides.ts` reads that from the parameters; the page of a template is at
 * the address of whatever it shows, which only the demo data knows.
 */
export function pageStory(page: unknown): StoryObj {
  const fixture = page as PageFixture;
  const { template } = fixture;
  const path = template === undefined ? `/${fixture.page?.slug ?? ''}` : undefined;
  return {
    parameters: { template, path: template === 'home' ? '/' : path },
    render: () => ({
      setup() {
        const { t } = useI18n();
        const outer = useCurrentPage();
        provide(CURRENT_PAGE_KEY, { ...outer, title: fixture.title, path: path ?? outer.path });
        let stop = (): void => {};
        onMounted(() => (stop = startReveal()));
        onBeforeUnmount(() => stop());
        return () => [
          h(
            Link,
            {
              href: '#main',
              as: EldraRouterLink,
              variant: 'standalone',
              class:
                'bg-primary text-primary-contrast rounded-md sr-only px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50',
            },
            () => t('nav.skipToContent')
          ),
          ...renderPageFixtureRegions(fixture, 'pageStory'),
        ];
      },
    }),
  };
}
