import { createEldraClient, type EldraRetryOptions } from '@eldrajs/sdk';
import { defineNuxtPlugin, useRuntimeConfig } from 'nuxt/app';
import { createSiteForms, FORMS_KEY } from '../storefront/siteForms';

/** The forms of a site without a shop; in a theme with one the storefront plugin provides them. */
export default defineNuxtPlugin({
  name: 'eldra-forms',
  setup(nuxtApp) {
    const config = useRuntimeConfig().public as unknown as {
      eldra?: { orgId?: string; siteId?: string; retry?: EldraRetryOptions | null };
      formsEndpoint?: string;
    };
    const locale = useEldraLocale();
    nuxtApp.vueApp.provide(
      FORMS_KEY,
      createSiteForms({
        client: createEldraClient({
          apiBaseUrl: useEldraApiBase().apiBase || undefined,
          orgId: config.eldra?.orgId || undefined,
          siteId: config.eldra?.siteId || undefined,
          retry: config.eldra?.retry ?? undefined,
          buildToken: useEldraBuildToken(),
        }),
        built: useEldraForms(),
        locale: () => locale.active ?? undefined,
        endpoint: config.formsEndpoint,
      })
    );
  },
});
