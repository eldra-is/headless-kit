<script setup lang="ts">
/** The days ahead with other hours than usual. A built page does not know the day, so the browser adds them. */
import { computed } from 'vue';
import { dateTimeFormat } from '@eldrajs/sdk/format/date';
import { useI18n } from 'vue-i18n';
import { useEditing } from '../../../app/composables/useEditing';
import { useFormatLocale } from '../../../app/composables/useRegionalFormat';
import { useToday } from '../../../app/composables/useToday';
import { useUiId } from '../../../app/composables/useUiId';
import { timesOf, writtenHours, type SpecialDay } from '../../../app/utils/openingHours';

/** How many of them a strip has room for. */
const MAX_IN_SHORT = 3;

const props = defineProps<{ days: SpecialDay[]; short?: boolean }>();
const { t } = useI18n();
const editing = useEditing();
const today = useToday();
const locale = useFormatLocale();
const headingId = `special-days-${useUiId()}`;

const ahead = computed(() => {
  if (today.value === null) return [];
  const { date } = today.value;
  const days = props.days.filter((day) => day.date >= date);
  return props.short ? days.slice(0, MAX_IN_SHORT) : days;
});
const dateOf = ({ date }: SpecialDay): string =>
  dateTimeFormat(locale.value, { day: 'numeric', month: 'long' }).format(
    new Date(`${date}T00:00:00Z`)
  );
</script>

<template>
  <section v-if="ahead.length > 0" :aria-labelledby="headingId">
    <component :is="short ? 'h3' : 'h2'" :id="headingId" class="font-heading text-xl font-bold">{{
      t('hours.special')
    }}</component>
    <dl class="mt-2.5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
      <template v-for="day in ahead" :key="day.date">
        <dt>
          {{ dateOf(day) }}<template v-if="day.name">, {{ day.name }}</template>
        </dt>
        <dd class="font-semibold">
          {{ writtenHours(day.hours) ?? t('hours.shut') }}
          <span
            v-if="editing && writtenHours(day.hours) !== null && timesOf(day.hours) === null"
            class="text-danger block text-sm font-normal"
            >{{ t('hours.invalid') }}</span
          >
        </dd>
      </template>
    </dl>
  </section>
</template>
