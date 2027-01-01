/**
 * For a text that stands on the section's own ground: on a `primary` or `accent` section it takes the
 * section's text colour, over its own `text`, `muted` or `danger`. Not for a text inside a control, a
 * card or anything else with a ground of its own. In full strength, since a merchant's colours may
 * have nothing to spare.
 */
export const SECTION_TEXT =
  'eldra:section-primary:text-primary-contrast eldra:section-accent:text-accent-contrast';

/** For an error: `danger` cannot be read on those two, so its message sits on a chip of the page's. */
export const SECTION_ERROR_CHIP =
  'eldra:section-primary:w-fit eldra:section-primary:rounded-sm eldra:section-primary:bg-background eldra:section-primary:px-2 eldra:section-primary:py-1 ' +
  'eldra:section-accent:w-fit eldra:section-accent:rounded-sm eldra:section-accent:bg-background eldra:section-accent:px-2 eldra:section-accent:py-1';
