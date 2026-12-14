import { FIELD_CLEAR_BUTTON, FIELD_CLEAR_SIZE } from '../input/classes';

type Size = 'sm' | 'md' | 'lg';

/** `DatePicker`'s class recipes. Not exported from the package: restyle through `classes`. */

export const ROOT = 'eldra:@container eldra:relative eldra:flex eldra:w-full eldra:flex-col';
export const FIELD = 'eldra:flex eldra:w-full eldra:min-w-0';
/** Two labelled fields side by side, stacked when the container is narrow. */
export const RANGE_FIELDS =
  'eldra:flex eldra:w-full eldra:min-w-0 eldra:flex-col eldra:gap-2 eldra:@sm:flex-row';
export const LABEL = 'eldra:text-label eldra:text-text';

/** The clear button: `Input`'s own. */
export const clearButton = (size: Size): string[] => [FIELD_CLEAR_BUTTON, FIELD_CLEAR_SIZE[size]];

/**
 * The calendar (or clock) button at the field's start: a plain icon in the text colour, with no
 * tile behind it on hover, in the clear button's box (24px at the least) and with its focus ring.
 */
export const calendarButton = (size: Size): string[] => [
  'eldra:inline-flex eldra:shrink-0 eldra:items-center eldra:justify-center eldra:rounded-[var(--eldra-radius-sm)]',
  'eldra:text-text eldra:enabled:cursor-pointer eldra:eldra-focus eldra:disabled:text-muted',
  FIELD_CLEAR_SIZE[size],
];

const PANEL_SURFACE = [
  'eldra:flex eldra:min-w-88 eldra:flex-col eldra:p-4 eldra:rounded-md eldra:border',
  'eldra:border-[color:var(--eldra-date-picker-panel-border,var(--eldra-color-border))]',
  'eldra:bg-[color:var(--eldra-date-picker-panel-background,var(--eldra-color-background))]',
  'eldra:text-[color:var(--eldra-date-picker-panel-text)]',
];

/**
 * The popup, as `Popover`'s panel: `absolute` for a `teleport: false` panel (the inline `fixed`
 * `useFloating` writes wins once teleported), over the page at `z-popover`, its colours its own.
 */
export const PANEL = [
  'eldra:absolute eldra:z-popover eldra:shadow-md eldra:animate-eldra-popover-in',
  ...PANEL_SURFACE,
];
/** `inline`: the same panel in the page, with no shadow. */
export const INLINE_PANEL = ['eldra:relative eldra:w-fit', ...PANEL_SURFACE];
/** The time view laid over the calendar. */
export const STAGE_OVERLAY =
  'eldra:absolute eldra:inset-0 eldra:z-1 eldra:bg-[color:var(--eldra-date-picker-panel-background,var(--eldra-color-background))]';
export const TIME_TOGGLE =
  'eldra:inline-flex eldra:h-9 eldra:items-center eldra:justify-center eldra:rounded-md eldra:px-9 eldra:text-muted eldra:eldra-focus eldra:cursor-pointer eldra:hover:bg-surface eldra:hover:text-text eldra:data-active:bg-surface';
export const ACTIONS = 'eldra:flex eldra:gap-2 eldra:pt-2';
