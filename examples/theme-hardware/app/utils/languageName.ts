/** "Íslenska" of "íslenska (Ísland)": a site has one of each language, so its country says nothing. */
export function languageName(name: string, locale: string): string {
  const language = name.replace(/\s*\(.+\)$/, '');
  return language.charAt(0).toLocaleUpperCase(locale) + language.slice(1);
}
