import { defineNuxtPlugin } from 'nuxt/app';
import { defineValidationRules } from '@eldrajs/ui/vee-validate';

/**
 * The kit's validation rules (`required`, `email`, `max`…), registered once, so every form in the
 * theme writes its constraints as `rules="required|email|max:254"` on the field, as Eldra Studio
 * does. The messages come from `@eldrajs/ui`'s own set, in the page's language
 * (`app/plugins/eldra-ui-messages.ts`); a field words one its own way with `ruleMessages`.
 */
export default defineNuxtPlugin({
  name: 'eldra-validation',
  setup() {
    defineValidationRules();
  },
});
