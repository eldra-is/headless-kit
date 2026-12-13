import { defineNuxtPlugin, isPrerendered, useRouter, useRuntimeConfig } from 'nuxt/app';
import { installAudienceGuard } from './audienceGuard';

/** A click onto a page the router guards is checked first (`./audienceGuard.ts`). */
export default defineNuxtPlugin({
  name: 'eldra:audience-guard',
  setup(nuxtApp) {
    if (import.meta.dev) return;
    const seo = useRuntimeConfig().public.eldraSeo as { isPreview?: boolean } | undefined;
    // A preview host checks no audience: the builder shows every page.
    if (seo?.isPreview === true) return;
    installAudienceGuard(useRouter(), {
      isPrerendered,
      isHydrating: () => nuxtApp.isHydrating === true,
      baseURL: useRuntimeConfig().app.baseURL,
      probe: async (address) => {
        try {
          const response = await fetch(address, {
            method: 'HEAD',
            redirect: 'manual',
            cache: 'no-store',
            credentials: 'same-origin',
          });
          return { type: response.type, status: response.status };
        } catch {
          return null;
        }
      },
      fullLoad: (href) => window.location.assign(href),
    });
  },
});
