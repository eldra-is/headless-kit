<script setup lang="ts">
/**
 * The address of the address form, inside its `Form`: the country, the street with the register's
 * suggestions, a slot for a second line, then the postcode and the town. It is `AddressFields`
 * drawn with the kit's `Field*` controls, so each field takes its `rules` and shows its message as
 * every other field of the form does; the autofill is the same `useAddressAutofill` that component
 * is built on, reading the form's values and writing the postcode and the town back into it.
 */
import { computed } from 'vue';
import type { StorefrontAccount } from '../../../app/storefront/account';
import { FieldWrapper, useAddressAutofill, useMessages, type SelectOption } from '@eldrajs/ui';
import {
  FieldAutocomplete,
  FieldInput,
  FieldSelect,
  type FormValues,
} from '@eldrajs/ui/vee-validate';

type AddressField = 'countryCode' | 'addressLine1' | 'postalCode' | 'city';

const props = defineProps<{
  /** The form's values, from its default slot. */
  values: FormValues;
  /** Writes one of the form's values (the `Form`'s own `setFieldValue`). */
  setValue: (path: AddressField, value: string) => void;
  countries: SelectOption[];
  lookup: StorefrontAccount['addressLookup'];
  ids: Record<AddressField, string>;
  labels: Record<'country' | 'street' | 'postcode' | 'city', string>;
  errors: Record<string, string>;
  rules: Partial<Record<AddressField, string>>;
  ruleMessages: Partial<Record<AddressField, Record<string, string>>>;
}>();

defineSlots<{
  /** After the street: a second address line. */
  default?: () => unknown;
}>();

const m = useMessages();
const text = (field: AddressField): string => String(props.values[field] ?? '');

const autofill = useAddressAutofill({
  lookup: () => props.lookup,
  country: () => text('countryCode'),
  street: () => text('addressLine1'),
  postcode: () => text('postalCode'),
  city: () => text('city'),
  setPostcode: (value) => props.setValue('postalCode', value),
  setCity: (value) => props.setValue('city', value),
});

const choosesCountry = computed(() => props.countries.length > 1);

// The spaces around a typed code go when the field is left; its case and inner spacing stay.
function trimPostcode(): void {
  const postcode = text('postalCode');
  if (postcode !== postcode.trim()) props.setValue('postalCode', postcode.trim());
}
</script>

<template>
  <div class="@container col-span-full grid min-w-0 gap-4">
    <FieldWrapper
      v-if="choosesCountry"
      :id="ids.countryCode"
      :label="labels.country"
      :error="errors.countryCode"
    >
      <FieldSelect name="countryCode" :options="countries" searchable />
    </FieldWrapper>
    <FieldWrapper :id="ids.addressLine1" :label="labels.street" :error="errors.addressLine1">
      <FieldAutocomplete
        v-if="autofill.offered.value"
        name="addressLine1"
        autocomplete="address-line1"
        :rules="rules.addressLine1"
        :rule-messages="ruleMessages.addressLine1"
        :suggestions="autofill.suggestions.value"
        :loading="autofill.searching.value"
        :min-length="3"
        @select="autofill.pick"
        @focus="autofill.enterStreet"
        @blur="autofill.leaveStreet"
      >
        <template #footer>{{ m.addressSource }}</template>
      </FieldAutocomplete>
      <FieldInput
        v-else
        name="addressLine1"
        autocomplete="address-line1"
        :rules="rules.addressLine1"
        :rule-messages="ruleMessages.addressLine1"
      />
    </FieldWrapper>
    <slot />
    <div class="@two-col:grid-cols-2 grid gap-4">
      <FieldWrapper :id="ids.postalCode" :label="labels.postcode" :error="errors.postalCode">
        <FieldInput
          name="postalCode"
          autocomplete="postal-code"
          :rules="rules.postalCode"
          :rule-messages="ruleMessages.postalCode"
          @blur="trimPostcode"
        />
      </FieldWrapper>
      <FieldWrapper :id="ids.city" :label="labels.city" :error="errors.city">
        <FieldInput
          name="city"
          autocomplete="address-level2"
          :rules="rules.city"
          :rule-messages="ruleMessages.city"
        />
      </FieldWrapper>
    </div>
  </div>
</template>
