import { inject } from 'vue';
import { FORMS_KEY } from '../storefront/siteForms';

/** The site's forms: their definitions, and where a submission goes. */
export function useForms() {
  const forms = inject(FORMS_KEY);
  if (forms === undefined) throw new Error('useForms: nothing provides FORMS_KEY');
  return forms;
}
