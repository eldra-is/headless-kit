import type { GenericValidateFunction } from 'vee-validate';

/** The platform's rules for a form field, for blocks, which do not import the SDK themselves. */
export { formDateMin, formEarliestDate, formPrefill, isIsoDate } from '@eldrajs/sdk';

/** A field's checks as a theme builds them, which any kit field takes: named rules, or a list that
 *  mixes them with checks of its own. */
export type FieldChecks =
  | string
  | Record<string, unknown>
  | ReadonlyArray<string | Record<string, unknown> | GenericValidateFunction>;
