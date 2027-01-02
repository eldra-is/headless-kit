<script setup lang="ts">
/**
 * An entry's values, read only, in the order of its type's fields: numbers and dates in the shop's
 * regional format, choices by their labels, a box as Yes or No, and a private value read without a
 * recent sign-in as hidden. A field with no value, and a value of a field the type no longer has,
 * are left out.
 */
import { computed } from 'vue';
import { formatNumber } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { useFormatDate, useFormatLocale } from '../../../app/composables/useRegionalFormat';
import type {
  DataEntry,
  DataEntryValue,
  DataField,
  DataType,
} from '../../../app/storefront/dataTypes';

const props = defineProps<{ type: DataType; entry: DataEntry }>();

const { t } = useI18n();
const formatLocale = useFormatLocale();
const formatDate = useFormatDate();

function optionLabel(field: DataField, key: string): string {
  return field.options.find((option) => option.key === key)?.label ?? key;
}

function numberShown(field: DataField, value: DataEntryValue): string {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return String(value);
  const digits =
    field.type === 'NUMBER' ? 0 : Math.min(/\.(\d+)$/.exec(String(value))?.[1]?.length ?? 0, 20);
  return formatNumber(number, {
    locale: formatLocale.value,
    minFraction: digits,
    maxFraction: digits,
  });
}

function shown(field: DataField, value: DataEntryValue): string | null {
  if (value === null || value === '' || (Array.isArray(value) && value.length === 0)) return null;
  switch (field.type) {
    case 'NUMBER':
    case 'DECIMAL':
      return numberShown(field, value);
    case 'DATE':
      return formatDate(String(value)) ?? String(value);
    case 'SINGLE_CHOICE':
      return optionLabel(field, String(value));
    case 'MULTIPLE_CHOICE':
      return (Array.isArray(value) ? value : [String(value)])
        .map((key) => optionLabel(field, key))
        .join(', ');
    case 'YES_NO':
      return value === true ? t('account.data.yes') : t('account.data.no');
    default:
      return String(value);
  }
}

const rows = computed(() =>
  props.type.fields.flatMap((field) => {
    const held = props.entry.values[field.key];
    if (held === undefined) return [];
    if (held.hidden) return [{ field, text: t('account.data.hiddenValue') }];
    const text = shown(field, held.value ?? null);
    return text === null ? [] : [{ field, text }];
  })
);
</script>

<template>
  <dl class="m-0 grid gap-3">
    <div v-for="row in rows" :key="row.field.key" :data-data-value="row.field.key">
      <dt class="text-body-sm text-muted flex items-center gap-1">
        {{ row.field.label }}
        <EldraIcon
          v-if="row.field.sensitive"
          name="lock"
          size="sm"
          :label="t('account.data.private')"
        />
      </dt>
      <dd class="text-text m-0 whitespace-pre-line">{{ row.text }}</dd>
    </div>
  </dl>
</template>
