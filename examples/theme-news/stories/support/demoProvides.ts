import type { EntryDoc } from '@eldrajs/theme-core';
import type { StoreAmounts } from '@eldrajs/sdk/tokens';
import {
  createStaticPublishedPages,
  PUBLISHED_PAGES_KEY,
  type PublishedPagesSource,
} from '@eldrajs/theme-vue';
import type { StoryContext } from '@storybook/vue3-vite';
import { ref, watch, type InjectionKey } from 'vue';
import { useI18n } from 'vue-i18n';
import { CURRENT_PAGE_KEY } from '../../app/composables/useCurrentPage';
import { ARCHIVE_KEY, CLOCK_KEY, PAGE_KEY, type NewsArchive } from '../../app/news/keys';
import { demoFormDefinition, demoFormSubmit } from '../../app/storefront/demoForms';
import type { StorefrontForms } from '../../app/storefront/formTypes';
import { FORMS_KEY } from '../../app/storefront/siteForms';
import { newsSite } from './newsSite';

/**
 * What a page provides its blocks beside the theme context, as demo data: the sample site's published
 * pages, the time it is there, a search, and the forms. Storybook and the tests both take it from here.
 */
export interface DemoProvides {
  provide: Record<symbol, unknown>;
  /** A store's currency, for `@eldrajs/ui`; this theme has no shop. */
  currency: string | undefined;
}

export type DemoCommerce = { currency: string };
/** What a spec may put in place of the demo forms, and the key blocks find them under. */
export type DemoSource = StorefrontForms;
export const DEMO_SOURCE_KEY = FORMS_KEY;

/** Which pages the site has, for a story or a spec about another one than the sample site. */
export const SITE_KEY: InjectionKey<(locale: string) => EntryDoc[]> = Symbol('demo-site');

/** The time in every story and spec: the day of the newest sample articles. */
export const DEMO_NOW = '2027-01-14T11:30:00.000Z';

const demoForms: StorefrontForms = {
  definition(key) {
    const { locale } = useI18n();
    const data = ref<ReturnType<typeof demoFormDefinition>>(null);
    watch([key, locale], ([wanted, tag]) => (data.value = demoFormDefinition(wanted, tag, '')), {
      immediate: true,
    });
    return { data, pending: ref(false), error: ref(null), refresh: async () => {} };
  },
  submit: demoFormSubmit,
};

const demoArchive: NewsArchive = { warm: async () => {}, older: async () => [] };

/** The pages of a site in the language a block is drawn in, as its page's own lists read them. */
export const demoPagesSource = (
  site: (locale: string) => EntryDoc[] = newsSite,
  currentPath?: string
): PublishedPagesSource => ({
  read(query) {
    const { locale } = useI18n();
    return createStaticPublishedPages(site(locale.value), currentPath).read(query);
  },
});

export function demoProvides(
  _options: { commerce?: DemoCommerce | null; storeAmounts?: StoreAmounts | null } = {}
): DemoProvides {
  return {
    provide: {
      [FORMS_KEY]: demoForms,
      [PUBLISHED_PAGES_KEY]: demoPagesSource(),
      [CLOCK_KEY]: { now: ref(DEMO_NOW), today: ref(DEMO_NOW) },
      [ARCHIVE_KEY]: demoArchive,
      [PAGE_KEY]: { siteName: 'Steinsnar', section: null },
      [CURRENT_PAGE_KEY]: { title: 'Steinsnar', publishedAt: DEMO_NOW, path: '/', search: '' },
    },
    currency: undefined,
  };
}

export const storyProvides = (_story: Pick<StoryContext, 'title' | 'id'>): DemoProvides =>
  demoProvides();
