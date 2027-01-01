import type { StoryObj } from '@storybook/vue3-vite';
import { Link } from '@eldrajs/ui';
import { h } from 'vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { renderPageFixtureRegions, type PageFixture } from './pageBlocks';

/** A sample page as the site draws it: the skip link of `app/app.vue`, then the page's landmarks. */
export function pageStory(page: unknown): StoryObj {
  return {
    render: () => ({
      setup() {
        const { t } = useI18n();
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
          ...renderPageFixtureRegions(page as PageFixture, 'pageStory'),
        ];
      },
    }),
  };
}
