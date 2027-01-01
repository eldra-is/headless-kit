/** Which version the shopper has picked. An option is offered when it can be bought with every option
 *  before it, so a sold-out choice never leaves nothing to press to get back. */

/** One variant, as the selection reads it: its id, its value per option name, and whether it can be bought. */
export interface SelectableVariant {
  id: string;
  /** The variant's value per option, keyed by the option's `name`, valued by the value's `value`. */
  options: Record<string, string>;
  buyable: boolean;
}

/** The shopper's choice: one value per option name. */
export type Selection = Record<string, string>;

/** The variant the selection names, or `undefined` when no variant has exactly those values. */
export function findVariant<T extends SelectableVariant>(
  variants: readonly T[],
  optionNames: readonly string[],
  selection: Selection
): T | undefined {
  return variants.find((variant) =>
    optionNames.every((name) => variant.options[name] === selection[name])
  );
}

/** Whether `value` of the option at `index` can be bought together with every earlier selected value. */
export function valueAvailable(
  variants: readonly SelectableVariant[],
  optionNames: readonly string[],
  index: number,
  value: string,
  selection: Selection
): boolean {
  const name = optionNames[index];
  if (name === undefined) return false;
  return variants.some(
    (variant) =>
      variant.buyable &&
      variant.options[name] === value &&
      optionNames
        .slice(0, index)
        .every((earlier) => variant.options[earlier] === selection[earlier])
  );
}
