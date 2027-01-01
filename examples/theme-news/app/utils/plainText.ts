import { stripStega } from '@eldrajs/theme-core/stega';

/**
 * An author's text as the code reads it, for an address, a date, a key or its letters: in the builder's
 * preview a text carries an invisible payload, which breaks each of them.
 */
export const plainText = (value: string | null | undefined): string =>
  stripStega(value ?? '').trim();
