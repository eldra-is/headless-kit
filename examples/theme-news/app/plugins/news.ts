import { createEldraClient, type EldraRetryOptions } from '@eldrajs/sdk';
import { defineNuxtPlugin, loadPayload, onNuxtReady, useRuntimeConfig, useState } from 'nuxt/app';
import { computed, ref } from 'vue';
import { ARCHIVE_KEY, CLOCK_KEY } from '../news/keys';

/** What the blocks of this theme ask the site for: the time, and the articles the search reads. */
export default defineNuxtPlugin({
  name: 'news',
  setup(nuxtApp) {
    const now = useState('news-now', () => new Date().toISOString());
    const inBrowser = ref(false);
    // Not at `app:mounted`: the page's blocks may still be waiting for their code, as the build drew them.
    onNuxtReady(() => {
      now.value = new Date().toISOString();
      inBrowser.value = true;
    });
    nuxtApp.vueApp.provide(CLOCK_KEY, {
      now,
      today: computed(() => (inBrowser.value ? now.value : null)),
    });

    const { eldra } = useRuntimeConfig().public as unknown as {
      eldra?: { orgId?: string; siteId?: string; retry?: EldraRetryOptions | null };
    };
    const locale = useEldraLocale();
    const client = createEldraClient({
      apiBaseUrl: useEldraApiBase().apiBase || undefined,
      orgId: eldra?.orgId || undefined,
      siteId: eldra?.siteId || undefined,
      retry: eldra?.retry ?? undefined,
    });
    nuxtApp.vueApp.provide(ARCHIVE_KEY, {
      async warm(searchPath) {
        // `usePublishedPages` finds its answer here under the same key, and reads the site without it.
        const payload = await nuxtApp.runWithContext(() => loadPayload(locale.path(searchPath)));
        Object.assign(nuxtApp.static.data, payload?.data);
      },
      async older(query) {
        const answer = (await client.catalog.search(query, {
          types: ['CMS_ENTRY'],
          schemas: ['page'],
          limit: 50,
          locale: locale.active ?? undefined,
        })) as { results: Array<{ title: string; targetUrl?: string }> | null };
        return (answer.results ?? []).flatMap(({ title, targetUrl }) =>
          targetUrl ? [{ title, path: targetUrl }] : []
        );
      },
    });
  },
});
