import { stripStega } from '@eldrajs/theme-core/stega';

/** What an author wrote, for the theme to compare or look up: in a preview it also carries marks nobody sees. */
export const plainText = (value: string | null | undefined): string =>
  stripStega(value ?? '').trim();
