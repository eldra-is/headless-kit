import type { Meta, StoryObj } from '@storybook/vue3-vite';
import page from '../../pages/stort-herbergi.page.json';
import { roomStory } from '../support/roomStory';

const meta: Meta = { title: 'Pages/Stort herbergi' };
export default meta;

export const Default: StoryObj = roomStory(page);
