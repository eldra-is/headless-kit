<script setup lang="ts">
import { computed } from 'vue';
import { Link, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { groupedDays, hasHours } from '../../../app/utils/openingHours';
import { telHref, type Shop } from './shop';

const props = defineProps<{ shop: Shop }>();
const { t } = useI18n();

const rows = computed(() =>
  groupedDays(props.shop.hours).map(({ from, to, hours }) => {
    const days =
      from === to ? t(`daysShort.${from}`) : `${t(`daysShort.${from}`)} - ${t(`daysShort.${to}`)}`;
    return { days, hours: hours ?? t('hours.shut') };
  })
);
</script>

<template>
  <div>
    <h3 class="font-heading text-xl font-bold">{{ shop.name }}</h3>
    <dl v-if="hasHours(shop.hours)" class="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-0.5">
      <template v-for="(row, nth) in rows" :key="nth">
        <dt class="first-letter:uppercase">{{ row.days }}</dt>
        <dd>{{ row.hours }}</dd>
      </template>
    </dl>
    <Link
      v-if="shop.phone"
      :href="telHref(shop.phone)"
      class="mt-2 inline-flex min-h-7 items-center font-semibold underline-offset-4"
      ><VisuallyHidden>{{ t('shops.phone') }} {{ shop.name }}{{ ' ' }}</VisuallyHidden
      >{{ shop.phone }}</Link
    >
  </div>
</template>
