import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { provide } from 'vue';
import page from '../../pages/home.page.json';
import { SITE_KEY } from '../support/demoProvides';
import { newSite } from '../support/newsSite';
import { pageStory } from '../support/pageStory';

/** The front page a newsroom sees first: the seeded stories, and no picture yet. */
export default {
  title: 'Pages/New site',
  decorators: [
    (story) => ({
      components: { story },
      setup: () => provide(SITE_KEY, newSite),
      template: '<story />',
    }),
  ],
} satisfies Meta;

export const Default: StoryObj = pageStory(page);
