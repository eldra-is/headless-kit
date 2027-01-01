import { createStaticPublishedPages, PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import type { StoryObj } from '@storybook/vue3-vite';
import { h, provide, type Component } from 'vue';
import { demoPages } from './demoPages';
import type { PageFixture } from './pageBlocks';
import { pageStory } from './pageStory';

/** A room's own page at its address, so that it leaves itself out of the other rooms, as on the site. */
export function roomStory(page: PageFixture): StoryObj {
  const Page = (pageStory(page).render as () => Component)();
  const pages = createStaticPublishedPages(demoPages, `/${page.page?.slug}`);
  return {
    render: () => ({
      setup() {
        provide(PUBLISHED_PAGES_KEY, pages);
        return () => h(Page);
      },
    }),
  };
}
