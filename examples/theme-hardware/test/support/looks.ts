import tokens from '../../tokens.json';
import { createEldraLookState, type EldraLookState } from '@eldrajs/theme-vue';

interface Looks {
  default: string;
  looks: Array<{ id: string; tokens?: { colors?: Record<string, string> } }>;
}

const file = Object.values(
  import.meta.glob<Looks>('../../looks.json', { eager: true, import: 'default' })
)[0];

/** The theme's looks for a test to run in each of: one, `null`, for a theme without any. */
export const themeLooks: ReadonlyArray<string | null> = file?.looks.map(({ id }) => id) ?? [null];

/** The colours a look gives another value. */
export const lookColors = (look: string | null): Record<string, string> =>
  file?.looks.find(({ id }) => id === look)?.tokens?.colors ?? {};

/** What `useEldraLook()` reads, in one look: the theme's default when none is named. */
export const lookState = (look: string | null = file?.default ?? null): EldraLookState =>
  createEldraLookState(
    look,
    file?.looks.map(({ id }) => id)
  );

/** A title's ending that names the look, for a theme with looks. */
export const inLook = (look: string | null): string => (look === null ? '' : ` in ${look}`);

/** Draws the page a browser spec opens in one look, with the theme's own colours and the look's over them. */
export function showLook(look: string): void {
  const root = document.documentElement;
  root.dataset.eldraLook = look;
  for (const [id, { value }] of Object.entries(tokens.colors)) {
    root.style.setProperty(`--eldra-color-${id}`, lookColors(look)[id] ?? value);
  }
}
