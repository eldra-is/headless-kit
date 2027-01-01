/** The theme's own languages, which the platform names by country too: "American English". */
const OWN: Record<string, string> = { en: 'English', is: 'Íslenska' };

/** "Deutsch" of "deutsch (Österreich)": a site has one of each language, so its country says nothing. */
export function languageName(name: string, locale: string): string {
  const own = OWN[locale.split('-')[0]!.toLowerCase()];
  if (own !== undefined) return own;
  const language = name.replace(/\s*\(.+\)$/, '');
  return language.charAt(0).toLocaleUpperCase(locale) + language.slice(1);
}
