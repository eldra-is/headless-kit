import { stripStega } from '@eldrajs/theme-core/stega';

/**
 * An author's text field, or `''` when it shows nothing. Emptiness is judged on the visible text
 * (`stripStega`), since a cleared field in the builder still carries the payload's bit characters;
 * the value itself is returned as is so the overlay can still edit it.
 */
export function authorText(value: string | null | undefined): string {
  const text = value ?? '';
  return stripStega(text).trim() === '' ? '' : text.trim();
}
