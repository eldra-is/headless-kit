<script setup lang="ts">
/**
 * A money field: `UnitInput` with `isCurrency` always on — the same twenty-line wrapper the
 * private library ships, and a one-to-one port of it (see `UnitInput`'s own doc comment, and the
 * README's "Additions beyond the spec" for the deliberate departures).
 *
 * Everything else is `UnitInput`'s: the live formatting, the caret mapping, the drag handle, the
 * clear button, the field context and the parts. `currency` defaults to `USD` and `narrowSymbol`
 * to `false`, the same sign `Price` prints (`ISK 2,800` in English, not `kr 2,800`).
 *
 * **Only props that were actually passed are forwarded.** Handing `UnitInput` every declared prop,
 * `undefined` included, would make it see a bound `modelValue` on a field nobody bound — and a
 * bound `modelValue` is a promise that the parent writes the value back, so an uncontrolled field
 * would clear itself one tick after every keystroke. The private wrapper spreads its props
 * wholesale and has exactly that edge; this one does not.
 *
 * `modelValue` is the one prop that cannot be decided by its **value**, because `undefined` is
 * both "nobody bound it" and "bound to a ref that has not been set yet" — and those are opposite
 * contracts. So it is read off this component's own vnode, exactly as `UnitInput` reads its own,
 * and forwarded whenever the parent bound it at all: `<CurrencyInput v-model="price" />` with
 * `price` starting `undefined` stays controlled, and reconciles to whatever the parent writes back.
 */
import { computed, getCurrentInstance, ref } from 'vue';
import UnitInput from '../unit-input/UnitInput.vue';
import type { CurrencyInputProps } from './types';

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<CurrencyInputProps>(), {
  currency: 'USD',
  narrowSymbol: false,
  // Undefined, not false: `UnitInput` takes these two from the field wrapper when they are unset,
  // and Vue would otherwise cast an absent one to `false` here and forward that.
  invalid: undefined,
  required: undefined,
});

const instance = getCurrentInstance();

/** Whether the parent binds `modelValue` at all — the presence of the prop, never its value. */
const bindsModelValue = computed(() => {
  const vnodeProps = instance?.vnode.props;
  if (!vnodeProps) return false;
  return (
    Object.prototype.hasOwnProperty.call(vnodeProps, 'modelValue') ||
    Object.prototype.hasOwnProperty.call(vnodeProps, 'model-value')
  );
});

const forwarded = computed(() => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (key === 'modelValue') continue;
    if (value !== undefined) result[key] = value;
  }
  // Present as a key whenever it was bound, `undefined` value included: that key is what tells
  // `UnitInput` it is controlled.
  if (bindsModelValue.value) result.modelValue = props.modelValue;
  return result;
});

const unit = ref<InstanceType<typeof UnitInput> | null>(null);

/** The `UnitInput`'s own `formatValue`, `isValid` and `invalidReason`. */
defineExpose({
  formatValue: (amount: number) => unit.value?.formatValue(amount) ?? '',
  isValid: computed(() => unit.value?.isValid ?? true),
  invalidReason: computed(() => unit.value?.invalidReason ?? null),
});
</script>

<template>
  <UnitInput ref="unit" v-bind="{ ...forwarded, ...$attrs }" is-currency>
    <template v-for="(_, slotName) in $slots" #[slotName]="scope">
      <slot :name="slotName" v-bind="scope ?? {}" />
    </template>
  </UnitInput>
</template>
