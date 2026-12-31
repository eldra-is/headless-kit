import type { ComputedRef, InjectionKey } from 'vue';

/** What a mounted `Chip` gives its group, so the group can find and focus it in one-choice mode. */
export interface ChipGroupEntry {
  value: () => string;
  el: () => HTMLElement;
  /** Whether the chip is a radio that can be chosen now. */
  enabled: () => boolean;
}

/**
 * What a `ChipGroup` tells the `Chip`s inside it.
 *
 * A `ChipGroup` does not render its children — a consumer places `<Chip>`s in its default slot,
 * same as `ButtonGroup` — so a child cannot be told its selected state or how to toggle through
 * props the group would otherwise have to thread down manually. Context is what lets a bare
 * `<Chip value="wool" selectable>` inside a `<ChipGroup>` need no wiring of its own: it injects
 * this optionally (`inject(CHIP_GROUP_KEY, null)`), and only a `Chip` with both a `value` and a
 * group above it defers to it — everywhere else, `Chip`'s own `selected` prop and
 * `update:selected` emit are the only source of truth (see `Chip.vue`'s own comment).
 */
export interface ChipGroupContext {
  /** Whether `value` is in the group's `modelValue`. */
  isSelected: (value: string) => boolean;
  /** Emits `update:modelValue` with `value` removed, or selected: alone in a one-choice group, else added. */
  toggle: (value: string) => void;
  /** The group's own `disabled`, which a member `Chip` combines with its own (either disables it). */
  disabled: boolean;
  /** Adds a mounted `Chip` to the group. Returns the function that removes it again. */
  register?: (entry: ChipGroupEntry) => () => void;
  /** Present when the group holds one choice (`multiple: false`): its chips are then radios. */
  radio?: {
    /** The selected chip cannot be cleared by activating it again. */
    required: boolean;
    /** The value of the one chip in the tab order. `undefined` while no chip can be chosen. */
    tabStop: () => string | undefined;
  };
}

/** The key a `ChipGroup` provides its `ChipGroupContext` on. */
export const CHIP_GROUP_KEY: InjectionKey<ComputedRef<ChipGroupContext>> =
  Symbol('eldra-ui:chip-group');
