import { FIELD_CLEAR_BUTTON, FIELD_CLEAR_SIZE } from '../input/classes';

type Size = 'sm' | 'md' | 'lg';

/** `DatePicker`'s class recipes. Not exported from the package: restyle through `classes`. */

export const ROOT = 'eldra:relative eldra:flex eldra:w-full eldra:flex-col eldra:gap-3';
export const FIELD = 'eldra:flex eldra:w-full eldra:min-w-0 eldra:items-center eldra:gap-2';
export const SEPARATOR = 'eldra:size-4 eldra:shrink-0 eldra:text-muted';

/** A button at the end of a field: `Input`'s own clear button. */
export const fieldButton = (size: Size): string[] => [FIELD_CLEAR_BUTTON, FIELD_CLEAR_SIZE[size]];

const BOX_HEIGHT: Record<Size, string> = {
  sm: 'eldra:control-h-sm',
  md: 'eldra:control-h',
  lg: 'eldra:control-h-lg',
};

/** In a range the calendar button stands beside the two fields, in a box of their height and boundary. */
export function standaloneButton(size: Size, disabled: boolean): string[] {
  return [
    'eldra:inline-flex eldra:aspect-square eldra:shrink-0 eldra:items-center eldra:justify-center',
    'eldra:eldra-field-border eldra:rounded-[var(--eldra-input-radius,var(--eldra-radius-md))] eldra:eldra-focus',
    BOX_HEIGHT[size],
    disabled
      ? 'eldra:bg-surface-strong eldra:border-border eldra:border-dashed eldra:text-muted eldra:cursor-not-allowed'
      : 'eldra:bg-background eldra:border-border-strong eldra:text-muted eldra:cursor-pointer eldra:hover:border-text eldra:hover:text-text',
  ];
}

/**
 * The popup, as `Popover`'s panel: `absolute` for a `teleport: false` panel (the inline `fixed`
 * `useFloating` writes wins once teleported), over the page at `z-popover`, its colours its own.
 */
export const PANEL = [
  'eldra:absolute eldra:z-popover eldra:flex eldra:flex-col eldra:gap-3 eldra:p-3',
  'eldra:rounded-md eldra:border eldra:shadow-md',
  'eldra:border-[color:var(--eldra-date-picker-panel-border,var(--eldra-color-border))]',
  'eldra:bg-[color:var(--eldra-date-picker-panel-background,var(--eldra-color-background))]',
  'eldra:text-[color:var(--eldra-date-picker-panel-text)]',
  'eldra:animate-eldra-popover-in',
];
export const INLINE_PANEL = 'eldra:flex';
export const ACTIONS = 'eldra:flex eldra:justify-end eldra:gap-2';
