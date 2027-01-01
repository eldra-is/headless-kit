/** On `<html>`: the look (`looks.json`) the page is drawn in, and what a look's stylesheet keys on. */
export const ELDRA_LOOK_ATTRIBUTE = 'data-eldra-look';

/** Which of the theme's looks a page is drawn in; `active` is `null` in a theme without any. */
export interface EldraLookState {
  active: string | null;
  /** Every look the theme has, in `looks.json`'s order. */
  readonly ids: readonly string[];
}

/**
 * Draws the page in another of the theme's looks, at once: the state and the document's attribute.
 * Only for a preview; a published page is built in its look. Anything but a look of this theme changes
 * nothing and answers `false`.
 */
export function setEldraLook(state: EldraLookState | undefined, look: unknown): boolean {
  if (state === undefined || typeof look !== 'string' || !state.ids.includes(look)) return false;
  state.active = look;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute(ELDRA_LOOK_ATTRIBUTE, look);
  }
  return true;
}
