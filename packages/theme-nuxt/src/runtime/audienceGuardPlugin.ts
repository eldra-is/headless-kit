import { defineNuxtPlugin, useRouter, useRuntimeConfig } from 'nuxt/app';
import { installAudienceGuard, watchPayloadFetches } from './audienceGuard';

/**
 * A click onto a page the router guards loads in full when the router refused its payload
 * (`./audienceGuard.ts`). `post`, so its guard runs after Nuxt's own payload guard has fetched.
 * Nothing to skip in development or on a preview: there every payload is served, or none is
 * fetched, and the guard sends no request of its own.
 */
export default defineNuxtPlugin({
  name: 'eldra:audience-guard',
  enforce: 'post',
  setup(nuxtApp) {
    const baseURL = useRuntimeConfig().app.baseURL;
    installAudienceGuard(useRouter(), {
      watch: watchPayloadFetches(globalThis, window.location.origin, baseURL),
      isHydrating: () => nuxtApp.isHydrating === true,
      baseURL,
      fullLoad: (href) => window.location.assign(href),
    });
  },
});
