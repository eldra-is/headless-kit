import type { IconComponent } from '../icon/types';

/** The parts a consumer can restyle through `classes`. */
export type SegmentedControlPart = 'option' | 'icon' | 'label';

/** The control heights `Button` uses for the same names: 2rem or 2.5rem. */
export type SegmentedControlSize = 'sm' | 'md';

export interface SegmentedControlOption {
  /** The value posted, and the one `modelValue` holds when this option is chosen. */
  value: string;
  /** The segment's text. With `iconOnly` it is still the option's accessible name. */
  label: string;
  /** A decorative icon before the label. */
  icon?: IconComponent;
  /** Native `disabled` for this option alone. */
  disabled?: boolean;
}

export interface SegmentedControlProps {
  /** The selected value (two-way). */
  modelValue?: string;
  /** The choices: a few, with short labels. For more, use `RadioGroup` or `Select`. */
  options: SegmentedControlOption[];
  /** The control's accessible name. It is never visible text. */
  ariaLabel: string;
  /** The shared native `name`. Generated when absent. */
  name?: string;
  /** `md` (the default) or `sm`. */
  size?: SegmentedControlSize;
  /** Fills its container, every segment taking an equal share of the width. */
  fill?: boolean;
  /** Draws the icon alone. An option without an icon still shows its label. */
  iconOnly?: boolean;
  /** Native `disabled` on every option. */
  disabled?: boolean;
  /** Per-part classes, appended to the part's own (they win by cascade layer). The root takes `class`. */
  classes?: Partial<Record<SegmentedControlPart, string>>;
}
