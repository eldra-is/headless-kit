import { nextTick } from 'vue';
import { starterFormSeeds } from '../formSeeds';
import type { StorefrontFormDefinition, StorefrontFormSubmitResult } from './formTypes';
import { localizeFormDefinition } from './forms';

/** A form this theme seeds, as the platform would serve it: for Storybook and the tests. */
export function demoFormDefinition(
  key: string,
  locale: string,
  shop: string
): StorefrontFormDefinition | null {
  const seed = starterFormSeeds().find((candidate) => candidate.key === key);
  if (seed === undefined) return null;
  const { notify, subscribe } = seed.actions;
  return localizeFormDefinition(
    {
      key: seed.key,
      name: seed.name,
      fields: seed.fields,
      honeypotField: 'website',
      turnstileSiteKey: null,
      success: seed.success,
      kinds: [
        'store',
        ...(notify ? (['notify'] as const) : []),
        ...(subscribe ? (['subscribe'] as const) : []),
      ],
      ...(subscribe?.consentText
        ? {
            // The platform fills `{shop}` in before it answers.
            consentText: Object.fromEntries(
              Object.entries(subscribe.consentText).map(([tag, text]) => [
                tag,
                text.replaceAll('{shop}', shop),
              ])
            ),
          }
        : {}),
    },
    locale
  );
}

/** Always succeeds; a spec that needs a refusal replaces `submit`. */
export async function demoFormSubmit(key: string): Promise<StorefrontFormSubmitResult> {
  await nextTick();
  const seed = starterFormSeeds().find((candidate) => candidate.key === key);
  return { ok: true, pending: seed?.actions.subscribe !== undefined };
}
