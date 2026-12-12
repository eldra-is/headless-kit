<script setup lang="ts">
import { computed } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useEldraUiLocale } from '../../composables/useLocale';
import { useMessages } from '../../composables/useMessages';
import { currencyTextAttributes } from '@eldrajs/sdk/live';
import FieldWrapper from '../field-wrapper/FieldWrapper.vue';
import Select from '../select/Select.vue';
import type { SelectOption } from '../select/types';
import type { CurrencyPickerProps } from './types';

const props = withDefaults(defineProps<CurrencyPickerProps>(), {
  modelValue: undefined,
  label: undefined,
  showLabel: false,
  size: 'sm',
  placement: 'auto',
  busy: false,
  locale: undefined,
  classes: undefined,
});

const emit = defineEmits<{ 'update:modelValue': [code: string] }>();

const eldra = useEldraScope();
const messages = useMessages();
const uiLocale = useEldraUiLocale();
const locale = computed(() => props.locale ?? uiLocale.value);

/**
 * The selling currencies' Icelandic names, as `@eldrajs/sdk/format`'s bundled data has them. The server
 * renders the options too, and a browser with no Icelandic data (Chromium) named them in English, so
 * every page with a picker failed to hydrate cleanly ("Íslensk króna" on the server, "Icelandic Króna"
 * in Chromium). The sdk's whole display-names table would add about 18 kB to this package; every runtime
 * has English and the other locales, so only these are carried.
 */
const ICELANDIC_NAMES: Readonly<Record<string, string>> = {
  ISK: 'íslensk króna',
  EUR: 'evra',
  USD: 'Bandaríkjadalur',
  GBP: 'sterlingspund',
  CAD: 'Kanadadalur',
  DKK: 'dönsk króna',
  NOK: 'norsk króna',
  SEK: 'sænsk króna',
};

function currencyName(code: string): string {
  try {
    const icelandic = /^is(-|$)/i.test(locale.value) ? ICELANDIC_NAMES[code] : undefined;
    const name =
      icelandic ?? new Intl.DisplayNames(locale.value, { type: 'currency' }).of(code) ?? code;
    return name.charAt(0).toLocaleUpperCase(locale.value) + name.slice(1);
  } catch {
    return code;
  }
}

// A value outside the list (a cart in a currency no longer offered) is still shown, never blank.
const codes = computed(() =>
  props.modelValue && !props.currencies.includes(props.modelValue)
    ? [...props.currencies, props.modelValue]
    : props.currencies
);
const options = computed<SelectOption[]>(() =>
  codes.value.map((code) => ({
    value: code,
    label: currencyName(code) === code ? code : `${currencyName(code)} (${code})`,
  }))
);

const selected = computed<string>({
  get: () => props.modelValue ?? '',
  set: (code) => emit('update:modelValue', code),
});

const {
  root: rootClass,
  label: labelClass,
  trigger: triggerClass,
  ...otherClasses
} = props.classes ?? {};
const selectClasses = computed(() => ({
  ...otherClasses,
  trigger: [props.busy ? 'eldra:opacity-60' : '', triggerClass ?? ''].join(' ').trim() || undefined,
}));
const labelClasses = computed(() =>
  props.showLabel ? { label: labelClass } : { label: 'eldra:sr-only' }
);

/**
 * **The closed value in every currency** (WS-1943, `@eldrajs/sdk/live`'s `currencyTextAttributes`):
 * a site's router may serve a page built in one currency in another, and then rewrites the text of
 * an element carrying `data-eldra-by-currency` to that currency's. The default value is marked
 * itself; a `value` slot gets `codeAttrs` (the code, every currency's) and `labelAttrs` (the full
 * label) to bind on the element holding exactly that text.
 */
const codeAttrs = computed(() =>
  currencyTextAttributes(Object.fromEntries(codes.value.map((code) => [code, code])))
);
const labelAttrs = computed(() =>
  currencyTextAttributes(
    Object.fromEntries(options.value.map((option) => [option.value, option.label]))
  )
);

/** A row's currency name alone, for an `optionContent` slot that prints the code apart from it. */
function nameOf(option: SelectOption): string {
  return currencyName(option.value);
}
</script>

<template>
  <FieldWrapper
    v-if="props.currencies.length > 1"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :label="label ?? messages.currencyPickerLabel"
    :classes="labelClasses"
    :class="rootClass"
    :aria-busy="busy ? 'true' : undefined"
  >
    <!-- The label's own content, with `showLabel`: an icon beside the words. -->
    <template v-if="$slots.label" #label><slot name="label" /></template>
    <Select
      v-model="selected"
      :options="options"
      :placement="placement"
      :searchable="false"
      :size="size"
      :classes="selectClasses"
    >
      <!-- `leading` and `value` are `Select`'s own, so a header can draw "Prices in ISK" with an
           icon; `value` gets the code and the full label, and defaults to the code. `codeAttrs` and
           `labelAttrs` go on the element holding that text, so a router can write it in another
           currency (`codeAttrs`/`labelAttrs` above). -->
      <template v-if="$slots.leading" #leading><slot name="leading" /></template>
      <!-- `optionContent` gets the code, the currency's name alone (`currencyName`; a slot prop
           cannot be called `name`) and the full label, so a row can print the code apart. -->
      <template v-if="$slots.optionContent" #optionContent="{ option, selected: chosen }">
        <slot
          name="optionContent"
          :code="option.value"
          :currency-name="nameOf(option)"
          :label="option.label"
          :selected="chosen"
        />
      </template>
      <template #value="{ option }">
        <slot
          name="value"
          :code="option.value"
          :label="option.label"
          :code-attrs="codeAttrs"
          :label-attrs="labelAttrs"
          ><span :data-eldra-scope="eldra.scope" v-bind="codeAttrs">{{ option.value }}</span></slot
        >
      </template>
    </Select>
  </FieldWrapper>
</template>
