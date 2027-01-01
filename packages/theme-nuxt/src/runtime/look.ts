/** The slice of the manifest's `looks` a build and a page need. */
export interface ThemeLooks {
  default: string;
  looks: ReadonlyArray<{ id: string }>;
}

/**
 * The look a site is drawn in: the merchant's stored choice when this build's theme has it, else the
 * theme's default. Core answers the choice as it is stored, because a build reads it before its own
 * theme is the active one. `null` for a theme without looks.
 */
export function resolveLook(looks: ThemeLooks | undefined, chosen: unknown): string | null {
  if (looks === undefined) return null;
  return looks.looks.some(({ id }) => id === chosen) ? (chosen as string) : looks.default;
}

/**
 * What the build says when it asked for the merchant's design and got no answer: it goes on, as with
 * every read, but the whole site is then drawn in another look than the one chosen, which a warning
 * about tokens does not tell.
 */
export const unreadLookWarning = (look: string, looks: ThemeLooks): string =>
  `[eldra] could not read which look was chosen in Studio: this site is built in "${look}", ` +
  `${look === looks.default ? 'the theme’s default look' : 'the look this build names'}, whatever was chosen`;
