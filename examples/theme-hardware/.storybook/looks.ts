import {
  applyLookDesignTokens,
  ELDRA_LOOK_ATTRIBUTE,
  generateDesignTokenCss,
} from '@eldrajs/theme-core';
import { createEldraLookState } from '@eldrajs/theme-vue';
import type { Preview } from '@storybook/vue3-vite';
import manifest from 'virtual:eldra/manifest';

/** The theme's looks (`looks.json`); `undefined` in a theme without any, which has no switch. */
export const themeLooks = manifest.looks;

/** One for every story, so the switch in the toolbar reaches the one on screen. */
export const lookState = createEldraLookState(
  themeLooks?.default ?? null,
  themeLooks?.looks.map(({ id }) => id)
);

/** Draws the story as a site in this look is: the attribute, and the look's tokens over the theme's. */
export function showLook(id: unknown): void {
  const look = themeLooks?.looks.find((one) => one.id === id);
  if (look === undefined) return;
  lookState.active = look.id;
  document.documentElement.setAttribute(ELDRA_LOOK_ATTRIBUTE, look.id);
  let style = document.querySelector<HTMLStyleElement>('style[data-story-look]');
  if (style === null) {
    style = document.createElement('style');
    style.dataset.storyLook = '';
  }
  style.textContent = generateDesignTokenCss(applyLookDesignTokens(manifest.tokens, look.tokens));
  // Last in the head, after the theme's own.
  document.head.append(style);
}

/** The switch in Storybook's toolbar. */
export const lookToolbar: Pick<Preview, 'globalTypes' | 'initialGlobals'> =
  themeLooks === undefined
    ? {}
    : {
        globalTypes: {
          look: {
            description: 'Look',
            toolbar: {
              title: 'Look',
              icon: 'paintbrush',
              items: themeLooks.looks.map(({ id, name }) => ({
                value: id,
                title: name['en-US'] ?? name.en ?? id,
              })),
              dynamicTitle: true,
            },
          },
        },
        initialGlobals: { look: themeLooks.default },
      };
