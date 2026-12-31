import type { FloatingPlacement } from '../../composables/useFloating';
import type { IconComponent } from '../icon/types';

/** `trigger` reaches the consumer's own element through the `trigger` slot's `attrs`. */
export type MenuPart = 'trigger' | 'panel' | 'list';

export interface MenuProps {
  /** Whether the menu is open (two-way). Self-managing when not bound. */
  modelValue?: boolean;
  /** Where the menu opens, in `Popover`'s vocabulary. Default `'bottom-start'`; flips when there is no room. */
  placement?: FloatingPlacement;
  /** The menu's accessible name. Default: the trigger's own name. */
  ariaLabel?: string;
  /** Per-part classes, appended to the part's own (they win by cascade layer). `class` lands on the panel. */
  classes?: Partial<Record<MenuPart, string>>;
}

export type MenuItemPart = 'icon' | 'label';

export type MenuItemTone = 'default' | 'danger';

export interface MenuItemProps {
  /** The visible text, and the item's accessible name. */
  label: string;
  /** A decorative leading icon. */
  icon?: IconComponent;
  /** `danger` for an action that destroys something. Default `'default'`. */
  tone?: MenuItemTone;
  /** Reachable with the arrow keys and announced as unavailable, but cannot be selected. Default `false`. */
  disabled?: boolean;
  /** Per-part classes, appended to the part's own (they win by cascade layer). The root is styled with `class`. */
  classes?: Partial<Record<MenuItemPart, string>>;
}
