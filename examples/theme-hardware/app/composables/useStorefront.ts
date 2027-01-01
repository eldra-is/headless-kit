import { inject } from 'vue';
import { STOREFRONT_KEY, type StorefrontSource } from '../storefront/types';

/**
 * The shop a page reads: `app/plugins/eldra-storefront.ts` provides the gateway's, and Storybook
 * (`stories/support/demoProvides.ts`) and the block specs (`test/support/mountBlock.ts`) the demo
 * one. Nothing here makes a demo shop of its own, or every site would carry it in its bundle.
 */
export function useStorefront(): StorefrontSource {
  const provided = inject(STOREFRONT_KEY, null);
  if (provided === null) {
    throw new Error('useStorefront() needs a storefront provided under STOREFRONT_KEY');
  }
  return provided;
}
