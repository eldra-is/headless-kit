import type { StoreAmounts } from '@eldrajs/sdk/tokens';
import type { StoryContext } from '@storybook/vue3-vite';
import { ref, watch } from 'vue';
import { demoFormDefinition, demoFormSubmit } from '../../app/storefront/demoForms';
import type { StorefrontForms } from '../../app/storefront/formTypes';
import { FORMS_KEY } from '../../app/storefront/siteForms';

/**
 * What a page provides its blocks beside the theme context, as demo data: this theme's own forms.
 * Storybook (`.storybook/eldra.ts`) and the tests (`test/support/mountBlock.ts`) both take it from here.
 */
export interface DemoProvides {
  provide: Record<symbol, unknown>;
  /** A store's currency, for `@eldrajs/ui`; this theme has no shop. */
  currency: string | undefined;
}

export type DemoCommerce = { currency: string };
/** What a spec may put in place of the demo forms, and the key blocks find them under. */
export type DemoSource = StorefrontForms;
export const DEMO_SOURCE_KEY = FORMS_KEY;

const demoForms: StorefrontForms = {
  definition(key) {
    const data = ref<ReturnType<typeof demoFormDefinition>>(null);
    watch(key, (wanted) => (data.value = demoFormDefinition(wanted, 'en-US', 'Sample site')), {
      immediate: true,
    });
    return { data, pending: ref(false), error: ref(null), refresh: async () => {} };
  },
  submit: demoFormSubmit,
};

export function demoProvides(
  _options: { commerce?: DemoCommerce | null; storeAmounts?: StoreAmounts | null } = {}
): DemoProvides {
  return { provide: { [FORMS_KEY]: demoForms }, currency: undefined };
}

export const storyProvides = (_story: Pick<StoryContext, 'title' | 'id'>): DemoProvides =>
  demoProvides();
