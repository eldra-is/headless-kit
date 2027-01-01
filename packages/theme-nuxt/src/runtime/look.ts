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
