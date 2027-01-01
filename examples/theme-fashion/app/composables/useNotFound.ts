import { useEldraLocale } from '@eldrajs/theme-vue';
import { computed, type ComputedRef } from 'vue';

/**
 * Where a build writes the page that is not there: once per language, `/404` in the first and
 * `/is-IS/404` in another. A host answers every address it does not have with the nearest `404.html`.
 */
const NOT_FOUND_PATH = '/404';

/** Whether an address is the not-found page's own, in the language of the page. */
export function useIsNotFoundPath(path: () => string): ComputedRef<boolean> {
  const locale = useEldraLocale();
  return computed(() => {
    const asked = path().replace(/\/+$/, '');
    return asked === NOT_FOUND_PATH || asked === locale.path(NOT_FOUND_PATH);
  });
}

/**
 * The not-found page in the language an address asks for, when the host answered with the first
 * language's file because it knows one `404.html` only. `null` when the page is in it already.
 */
export function useNotFoundInLanguageOf(baseURL = '/'): (address: string) => string | null {
  const locale = useEldraLocale();
  const first = (path: string) => path.split('/')[1];
  const base = baseURL.replace(/\/+$/, '');
  return (address) => {
    const path = address.startsWith(`${base}/`) ? address.slice(base.length) : address;
    const language = locale.supported.find(
      (tag) => tag !== locale.defaultLocale && first(locale.switchPath(tag)) === first(path)
    );
    return language === undefined || language === locale.active
      ? null
      : locale.switchPath(language);
  };
}
