import type { EldraClient, EldraFormDefinition } from '@eldrajs/sdk';
import { ref, watch, type InjectionKey } from 'vue';
import type { StorefrontForms, StorefrontFormRead } from './formTypes';
import {
  localizeFormDefinition,
  postToFormsEndpoint,
  submitFailure,
  toSubmitResult,
} from './forms';

export const FORMS_KEY: InjectionKey<StorefrontForms> = Symbol.for('eldra.theme.forms');

export interface SiteFormsOptions {
  client: Pick<EldraClient, 'forms'>;
  /** The definitions the build read, by key: the first paint. */
  built: Readonly<Record<string, EldraFormDefinition>>;
  locale: () => string | undefined;
  /** Where submissions go in place of the platform, when the theme has a form backend of its own. */
  endpoint?: string;
}

/**
 * The site's forms from the platform. A browser always reads a definition again: an edit in Studio
 * shows with no build, and so does a spam check that was turned on since.
 */
export function createSiteForms({
  client,
  built,
  locale,
  endpoint,
}: SiteFormsOptions): StorefrontForms {
  return {
    definition(key) {
      const raw = ref<EldraFormDefinition | null>(null);
      const result: StorefrontFormRead = {
        data: ref(null),
        pending: ref(false),
        error: ref(null),
        refresh: read,
      };
      let latest = 0;

      async function read(): Promise<void> {
        const wanted = key.value;
        const mine = (latest += 1);
        if (wanted === '') return;
        result.pending.value = raw.value === null;
        try {
          const answer = await client.forms.get(wanted);
          if (mine !== latest) return;
          raw.value = answer;
          result.error.value = null;
        } catch (error) {
          // What the build read stays on screen.
          if (mine === latest && raw.value === null) {
            result.error.value = error instanceof Error ? error.message : String(error);
          }
        } finally {
          if (mine === latest) result.pending.value = false;
        }
      }

      watch(
        key,
        (wanted) => {
          raw.value = built[wanted] ?? null;
          result.error.value = null;
          result.pending.value = wanted !== '' && raw.value === null;
          if (typeof window !== 'undefined') void read();
        },
        { immediate: true }
      );
      // Localized again when the page's language changes.
      watch(
        [raw, locale],
        ([definition]) => {
          try {
            result.data.value =
              definition === null ? null : localizeFormDefinition(definition, locale());
          } catch (error) {
            result.data.value = null;
            result.error.value = error instanceof Error ? error.message : String(error);
          }
        },
        { immediate: true, flush: 'sync' }
      );
      return result;
    },

    async submit(key, { values, turnstileToken, hp }) {
      const submission = {
        values,
        locale: locale() ?? 'en-US',
        pagePath: typeof location === 'undefined' ? '/' : location.pathname,
        ...(turnstileToken ? { turnstileToken } : {}),
        ...(hp ? { hp } : {}),
      };
      if (endpoint) return postToFormsEndpoint(endpoint, { key, ...submission });
      try {
        return toSubmitResult(await client.forms.submit(key, submission));
      } catch (error) {
        return submitFailure(error);
      }
    },
  };
}
