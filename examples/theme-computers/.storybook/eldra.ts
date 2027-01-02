import type { Decorator } from '@storybook/vue3-vite';
import { provide } from 'vue';
import { createEldraClient } from '@eldrajs/theme-core';
import { flattenMessages } from '@eldrajs/theme-core/i18n';
import { createStaticPublishedPages, provideEldra, PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import {
  enUS as uiEnUS,
  provideEldraUiCurrency,
  provideEldraUiLocale,
  provideEldraUiMessages,
} from '@eldrajs/ui';
import { demoPages } from '../stories/support/demoPages';
import { storyProvides } from '../stories/support/demoProvides';
import { storybookI18n } from './i18n';
import { lookState, showLook } from './looks';
import enUSMessages from '../i18n/en-US.json';
import isISMessages from '../i18n/is-IS.json';

/**
 * Provides the same `EldraContext` a real page gets from
 * `@eldrajs/theme-nuxt`'s runtime plugin, so a block rendered as a story
 * sees exactly what it sees in production: a client (never called —
 * stories pass `entry` data directly via args, no block here fetches), read
 * mode (`preview.active` stays `false`, its `createEldraPreviewState()`
 * default — there is no Studio bridge in Storybook), and a fixed content
 * locale. `provideEldra` builds the rest of the context
 * (`@eldrajs/theme-vue`'s own `EldraContext`) with its own safe defaults,
 * which is all a block needs: none of the 33 starter blocks read
 * `designTokens` directly, only the CSS custom properties
 * `virtual:eldra/tokens.css` sets (imported once in `preview.ts`).
 *
 * What a page of a shop provides beside it (the demo storefront) comes from
 * `stories/support/demoProvides.ts`.
 */
export const withEldraContext: Decorator = (story, storyContext) => {
  showLook(storyContext.globals.look);
  return {
    components: { story },
    setup() {
      const context = provideEldra({
        look: lookState,
        client: createEldraClient({
          gatewayUrl: 'https://storybook.invalid',
          orgId: 'storybook',
        }),
        // The same catalogue `storybookI18n` (`./i18n.ts`) installs — nothing in Storybook reads
        // `context.messages` directly today, but the shape should match a real page's (the merged/
        // resolved `virtual:eldra/messages`) rather than the empty fallback `provideEldra` otherwise
        // defaults to.
        messages: {
          defaultLocale: 'en-US',
          locales: {
            'en-US': flattenMessages(enUSMessages),
            'is-IS': flattenMessages(isISMessages),
          },
        },
      });
      context.preview.locale = 'en-US';
      // No story here switches language (see the module doc comment on `storybookI18n`), so
      // `storybookI18n.global.locale.value` only ever needs setting to confirm it, not to follow a
      // switch — unlike `app/plugins/eldra-i18n.ts`'s real watcher. Cast: `context.preview.locale` is
      // a plain `string | null` (`EldraContext`'s own shape), narrower than what this file actually
      // ever assigns it (the literal above).
      storybookI18n.global.locale.value = context.preview.locale as 'en-US' | 'is-IS';
      // The same wiring `app/plugins/eldra-ui-messages.ts` does on a real page:
      // `@eldrajs/ui`'s own strings and number locale follow the story's content
      // locale, and its store currency comes from the storefront rather than the
      // locale — on a real page the platform publishes it, here the demo source
      // declares it (`DEMO_COMMERCE`, US dollars, the currency every Northwind
      // amount in the fixtures is quoted in). `uiEnUS` directly: every story here renders `en-US`.
      provideEldraUiMessages(uiEnUS);
      provideEldraUiLocale(context.preview.locale);
      provide(PUBLISHED_PAGES_KEY, createStaticPublishedPages(demoPages));
      const demo = storyProvides(storyContext);
      provideEldraUiCurrency(demo.currency);
      for (const key of Object.getOwnPropertySymbols(demo.provide)) provide(key, demo.provide[key]);
      return {};
    },
    template: '<story />',
  };
};
