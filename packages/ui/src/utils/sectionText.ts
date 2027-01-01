/**
 * For a text that stands on the ground its field stands on. On a `primary` or `accent` section it takes
 * the colour of the text around it, where it otherwise has a colour of its own: the section's, or that of
 * a light card inside it, marked or not. Not for a text inside a control, which has its own ground.
 */
export const SECTION_TEXT = 'eldra:section-primary:text-inherit eldra:section-accent:text-inherit';

/** The same for a text that is quieter than its label: a help text, a hint, "(optional)". */
export const SECTION_QUIET_TEXT =
  'eldra:section-primary:text-current/90 ' + 'eldra:section-accent:text-current/90';

/**
 * For an error: `danger` cannot be read on those two, so its message sits on a chip of the page's
 * background. The edge is a shadow, so nothing moves for it.
 */
export const SECTION_ERROR_CHIP =
  'eldra:section-primary:w-fit eldra:section-primary:rounded-xs eldra:section-primary:bg-background eldra:section-primary:ring-3 eldra:section-primary:ring-background ' +
  'eldra:section-accent:w-fit eldra:section-accent:rounded-xs eldra:section-accent:bg-background eldra:section-accent:ring-3 eldra:section-accent:ring-background';
