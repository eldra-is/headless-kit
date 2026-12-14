import { defineRule } from 'vee-validate';
import { VALIDATION_RULES } from './rules';

/**
 * Registers the kit's rules with vee-validate (`defineRule`), so a rule string or object names them:
 * `rules="required|email|max:254"`, `:rules="{ required: true, max: 80, regex: pattern }"`.
 *
 * The names and parameters are `@vee-validate/rules`' own: `required`, `email`, `min`, `max`,
 * `min_value`, `max_value`, `between`, `numeric`, `integer`, `decimal`, `regex`, `length`,
 * `digits`, `one_of`, `not_one_of`, `confirmed` and `url`. Call it once where the app starts (a
 * plugin, a Storybook preview, a test set-up); calling it again only registers the same rules
 * again. A rule of the same name registered before is replaced.
 *
 * A failed rule is shown in the field's own locale and words: see `ruleMessage` and a field's
 * `ruleMessages`.
 */
export function defineValidationRules(): void {
  for (const [name, validator] of Object.entries(VALIDATION_RULES)) {
    defineRule(name, validator as Parameters<typeof defineRule>[1]);
  }
}
