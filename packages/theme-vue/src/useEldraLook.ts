import { computed, inject, type ComputedRef } from 'vue';
import { ELDRA_KEY } from './context';

/**
 * The look the page is drawn in (`looks.json`), or `null` in a theme without looks. Read it only for
 * what the look's stylesheet cannot do, such as how many cards a carousel moves: the markup and the
 * reading order are the same in every look. It is the same when the page is built and in the
 * browser, and changes only in Studio's preview.
 */
export function useEldraLook(): ComputedRef<string | null> {
  const context = inject(ELDRA_KEY, null);
  return computed(() => context?.look?.active ?? null);
}
