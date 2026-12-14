<script setup lang="ts">
/**
 * `AddressFields` bound to a `Form`: the country, the street with the register's suggestions, a slot
 * for a second line, then the postcode and the town, each a `Field*` at its own path of the form
 * (`names`), checked by its own `rules` and showing the form's message for it. The autofill is
 * `useAddressAutofill`, as `AddressFields`' is: a picked or whole typed address fills in the
 * postcode, a whole postcode the town, never over what was typed by hand, by writing the form's
 * values.
 *
 * The same layout, parts, `data-testid`s and `autocomplete` tokens as `AddressFields`, so a theme
 * swaps one for the other without restyling.
 */
import { computed, inject } from 'vue';
import { FormContextKey } from 'vee-validate';
import type { AutocompleteSuggestion } from '../components/autocomplete/types';
import type { AddressField } from '../components/address-fields/types';
import type { SelectOption } from '../components/select/types';
import { useAddressAutofill } from '../components/address-fields/useAddressAutofill';
import FieldWrapper from '../components/field-wrapper/FieldWrapper.vue';
import { useEldraScope } from '../composables/useEldraScope';
import { useMessages } from '../composables/useMessages';
import { useUiId } from '../utils/id';
import { FORM_SHOWN_ERRORS_KEY } from './context';
import FieldAutocomplete from './FieldAutocomplete.vue';
import FieldInput from './FieldInput.vue';
import FieldSelect from './FieldSelect.vue';
import type { FieldAddressFieldsProps } from './types';

const eldra = useEldraScope();

const props = withDefaults(defineProps<FieldAddressFieldsProps>(), {
  countries: (): SelectOption[] => [],
  lookup: null,
  names: undefined,
  ids: undefined,
  disabled: undefined,
  messages: undefined,
  rules: undefined,
  ruleMessages: undefined,
});

const emit = defineEmits<{
  /** An address was picked from the street's list. */
  select: [suggestion: AutocompleteSuggestion];
}>();

defineSlots<{
  /** After the street: a second address line. */
  default?: () => unknown;
}>();

const m = useMessages(() => props.messages);
const form = inject(FormContextKey, null);
const shown = inject(FORM_SHOWN_ERRORS_KEY, null);

const nameOf = (field: AddressField): string => props.names?.[field] ?? field;
const generated = useUiId('address');
const idOf = (field: AddressField): string => props.ids?.[field] ?? `${generated.value}-${field}`;
const errorOf = (field: AddressField): string | undefined => shown?.value[nameOf(field)];

const valueOf = (field: AddressField): string => {
  const value = form?.values[nameOf(field)] as unknown;
  return typeof value === 'string' ? value : '';
};
const setValue = (field: AddressField, value: string): void => {
  form?.setFieldValue(nameOf(field), value);
};

const choosesCountry = computed(() => props.countries.length > 1);

const autofill = useAddressAutofill({
  lookup: () => props.lookup,
  country: () => valueOf('country') || props.countries[0]?.value || 'IS',
  street: () => valueOf('street'),
  postcode: () => valueOf('postcode'),
  city: () => valueOf('city'),
  setPostcode: (value) => setValue('postcode', value),
  setCity: (value) => setValue('city', value),
});

const pick = (suggestion: AutocompleteSuggestion): void => {
  autofill.pick(suggestion);
  emit('select', suggestion);
};
// The spaces around a typed code go when the field is left; its case and inner spacing stay.
const trimPostcode = (): void => {
  const postcode = valueOf('postcode');
  if (postcode !== postcode.trim()) setValue('postcode', postcode.trim());
};

const rootClasses = computed(() => [
  'eldra:@container eldra:col-span-full eldra:grid eldra:min-w-0 eldra:gap-4',
  props.classes?.root,
]);
const placeClasses = computed(() => [
  'eldra:grid eldra:gap-4 eldra:@two-col:grid-cols-2',
  props.classes?.place,
]);
</script>

<template>
  <div
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    :data-eldra-slot="eldra.slotHost('default')"
    data-part="root"
    :class="rootClasses"
  >
    <FieldWrapper
      v-if="choosesCountry"
      :id="idOf('country')"
      :label="m.addressCountry"
      :error="errorOf('country')"
    >
      <FieldSelect
        :name="nameOf('country')"
        :options="countries"
        :rules="rules?.country"
        :rule-messages="ruleMessages?.country"
        :disabled="disabled"
        searchable
        data-testid="address-country"
      />
    </FieldWrapper>
    <FieldWrapper :id="idOf('street')" :label="m.addressStreet" :error="errorOf('street')">
      <FieldAutocomplete
        v-if="autofill.offered.value"
        :name="nameOf('street')"
        autocomplete="address-line1"
        :rules="rules?.street"
        :rule-messages="ruleMessages?.street"
        :suggestions="autofill.suggestions.value"
        :loading="autofill.searching.value"
        :min-length="3"
        :disabled="disabled"
        data-testid="address-street"
        @select="pick"
        @focus="autofill.enterStreet"
        @blur="autofill.leaveStreet"
      >
        <template #footer>{{ m.addressSource }}</template>
      </FieldAutocomplete>
      <FieldInput
        v-else
        :name="nameOf('street')"
        autocomplete="address-line1"
        :rules="rules?.street"
        :rule-messages="ruleMessages?.street"
        :disabled="disabled"
        data-testid="address-street"
      />
    </FieldWrapper>
    <slot />
    <div :data-eldra-scope="eldra.scope" data-part="place" :class="placeClasses">
      <FieldWrapper :id="idOf('postcode')" :label="m.addressPostcode" :error="errorOf('postcode')">
        <FieldInput
          :name="nameOf('postcode')"
          autocomplete="postal-code"
          :rules="rules?.postcode"
          :rule-messages="ruleMessages?.postcode"
          :disabled="disabled"
          data-testid="address-postcode"
          @blur="trimPostcode"
        />
      </FieldWrapper>
      <FieldWrapper :id="idOf('city')" :label="m.addressCity" :error="errorOf('city')">
        <FieldInput
          :name="nameOf('city')"
          autocomplete="address-level2"
          :rules="rules?.city"
          :rule-messages="ruleMessages?.city"
          :disabled="disabled"
          data-testid="address-city"
        />
      </FieldWrapper>
    </div>
  </div>
</template>
