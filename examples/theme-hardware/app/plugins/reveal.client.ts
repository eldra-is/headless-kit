import { defineNuxtPlugin } from 'nuxt/app';
import { startReveal } from '../utils/reveal';

// Not in a frame: that is the page builder, where an author has to see every block at once.
export default defineNuxtPlugin((nuxtApp) => {
  if (window.self !== window.top) return;
  nuxtApp.hooks.hookOnce('app:suspense:resolve', () => void startReveal());
});
