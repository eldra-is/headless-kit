import { useEldraLocale } from '@eldrajs/theme-vue';
import { computed } from 'vue';

const NAMES: Readonly<Record<string, string>> = { en: 'English', is: 'Íslenska' };

/** This page in the site's other languages, each named in its own. */
export function useOtherLanguages() {
  const locales = useEldraLocale();
  return computed(() =>
    locales.supported
      .filter((tag) => tag !== locales.active)
      .map((tag) => ({
        tag,
        href: locales.switchPath(tag),
        name: NAMES[tag.split('-')[0]!] ?? locales.name(tag),
      }))
  );
}
