<script setup lang="ts">
import { computed, ref, watch, type WritableComputedRef } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useMessages } from '../../composables/useMessages';
import { useUiId } from '../../utils/id';
import Autocomplete from '../autocomplete/Autocomplete.vue';
import type { AutocompleteSuggestion } from '../autocomplete/types';
import FieldWrapper from '../field-wrapper/FieldWrapper.vue';
import Input from '../input/Input.vue';
import Select from '../select/Select.vue';
import type { AddressField, AddressFieldsProps } from './types';
import { useAddressAutofill } from './useAddressAutofill';

/**
 * An address in four fields: the country, the street with the addresses the typed text could be
 * (`Autocomplete`), the postcode, which fills in the town, and the town. The register's reads are
 * the caller's (`lookup`), so the same component works on a site Eldra's router serves, on a
 * headless site and in a test. Each control keeps the browser's own `autocomplete` token, so the
 * browser can still fill the whole form at once.
 *
 * Laid out as its own grid that spans every column of a `FormLayout`; the default slot goes after
 * the street (a second address line). The rules are `useAddressAutofill`'s.
 */

const eldra = useEldraScope();

const props = withDefaults(defineProps<AddressFieldsProps>(), {
  country: undefined,
  street: undefined,
  postcode: undefined,
  city: undefined,
  countries: () => [],
  lookup: null,
  names: undefined,
  ids: undefined,
  errors: undefined,
  messages: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  'update:country': [value: string];
  'update:street': [value: string];
  'update:postcode': [value: string];
  'update:city': [value: string];
  /** An address was picked from the street's list. `update:street` fires just before it. */
  select: [suggestion: AutocompleteSuggestion];
}>();

defineSlots<{
  /** After the street: a second address line. */
  default?: () => unknown;
}>();

const m = useMessages(() => props.messages);

/** Controlled when the parent binds the field, self-managing when it does not. */
function fieldModel(field: AddressField, fallback: () => string): WritableComputedRef<string> {
  const internal = ref(props[field] ?? fallback());
  watch(
    () => props[field],
    (value) => {
      if (value !== undefined) internal.value = value;
    }
  );
  return computed({
    get: () => props[field] ?? internal.value,
    set: (value) => {
      if (props[field] === undefined) internal.value = value;
      // Each event name is spelled out, so the emit stays typed.
      if (field === 'country') emit('update:country', value);
      else if (field === 'street') emit('update:street', value);
      else if (field === 'postcode') emit('update:postcode', value);
      else emit('update:city', value);
    },
  });
}

const country = fieldModel('country', () => props.countries[0]?.value ?? 'IS');
const street = fieldModel('street', () => '');
const postcode = fieldModel('postcode', () => '');
const city = fieldModel('city', () => '');

const autofill = useAddressAutofill({
  lookup: () => props.lookup,
  country: () => country.value,
  street: () => street.value,
  postcode: () => postcode.value,
  city: () => city.value,
  setPostcode: (value) => (postcode.value = value),
  setCity: (value) => (city.value = value),
});

const choosesCountry = computed(() => props.countries.length > 1);

const generated = useUiId('address');
const idOf = (field: AddressField): string => props.ids?.[field] ?? `${generated.value}-${field}`;
const nameOf = (field: AddressField): string => props.names?.[field] ?? field;

const pick = (suggestion: AutocompleteSuggestion): void => {
  autofill.pick(suggestion);
  emit('select', suggestion);
};
// The spaces around a typed code go when the field is left; its case and inner spacing stay.
const trimPostcode = (): void => {
  if (postcode.value !== postcode.value.trim()) postcode.value = postcode.value.trim();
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
      :error="errors?.country"
      :required="required"
    >
      <Select
        v-model="country"
        :name="nameOf('country')"
        :options="countries"
        :disabled="disabled"
        searchable
        data-testid="address-country"
      />
    </FieldWrapper>
    <FieldWrapper
      :id="idOf('street')"
      :label="m.addressStreet"
      :error="errors?.street"
      :required="required"
    >
      <Autocomplete
        v-if="autofill.offered.value"
        v-model="street"
        :name="nameOf('street')"
        autocomplete="address-line1"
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
      </Autocomplete>
      <Input
        v-else
        v-model="street"
        :name="nameOf('street')"
        autocomplete="address-line1"
        :disabled="disabled"
        data-testid="address-street"
      />
    </FieldWrapper>
    <slot />
    <div :data-eldra-scope="eldra.scope" data-part="place" :class="placeClasses">
      <FieldWrapper
        :id="idOf('postcode')"
        :label="m.addressPostcode"
        :error="errors?.postcode"
        :required="required"
      >
        <Input
          v-model="postcode"
          :name="nameOf('postcode')"
          autocomplete="postal-code"
          :disabled="disabled"
          data-testid="address-postcode"
          @blur="trimPostcode"
        />
      </FieldWrapper>
      <FieldWrapper
        :id="idOf('city')"
        :label="m.addressCity"
        :error="errors?.city"
        :required="required"
      >
        <Input
          v-model="city"
          :name="nameOf('city')"
          autocomplete="address-level2"
          :disabled="disabled"
          data-testid="address-city"
        />
      </FieldWrapper>
    </div>
  </div>
</template>
