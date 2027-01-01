import type { Meta, StoryObj } from '@storybook/vue3-vite';
import page from '../../pages/svita.page.json';
import { roomStory } from '../support/roomStory';

const meta: Meta = { title: 'Pages/Svita' };
export default meta;

export const Default: StoryObj = roomStory(page);
