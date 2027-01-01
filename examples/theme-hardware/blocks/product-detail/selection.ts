/**
 * **Which variant the shopper has picked, and what else they could pick** (WS-2067).
 *
 * A product's options are only half of what a buy box needs: "Moss" and "M" can each be in stock
 * while "Moss / M" is not. So availability is decided per *combination*, from the product's
 * variants, never per option value on its own. Pure and framework-free, so `__tests__/selection.spec.ts`
 * proves the rules without mounting the block.
 *
 * **Options are read in order, the way a shopper reads them.** The first option's values (colour, on
 * an ordinary product) are available when any of their variants can be bought; a later option's
 * values are available when a variant with that value *and every earlier selected value* can be.
 * So picking a sold-out colour crosses out every size, and picking a size never crosses out a
 * colour, which would leave a shopper with nothing to click to get back.
 */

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

/**
 * Whether another value of the last option can be bought with the rest of the selection: what makes
 * "Other sizes are in stock" true for a sold-out size. `false` for a product with no options.
 */
export function otherValueAvailable(
  variants: readonly SelectableVariant[],
  optionNames: readonly string[],
  selection: Selection
): boolean {
  const last = optionNames.at(-1);
  if (last === undefined) return false;
  const rest = optionNames.slice(0, -1);
  return variants.some(
    (variant) =>
      variant.buyable &&
      variant.options[last] !== selection[last] &&
      rest.every((name) => variant.options[name] === selection[name])
  );
}
