<script setup lang="ts">
/** "Open today 08:00 - 18:00" of one shop of the site's Shops page. A built page is for any day, so it
 *  says only "Opening hours" until the browser knows what day it is, and the name of the page it leads
 *  to while no hours are written. */
import { computed } from 'vue';
import { Link } from '@eldrajs/ui';
import { stripStega } from '@eldrajs/theme-core/stega';
import { usePublishedPages } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { useSpecialDays } from '../../../app/composables/useSpecialDays';
import { useToday } from '../../../app/composables/useToday';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import { authorText } from '../../../app/utils/authorText';
import { hasHours, timesOf, writtenHours, type WeekHours } from '../../../app/utils/openingHours';

const props = defineProps<{ shop?: string; link: ThemeLink }>();
const { t } = useI18n();
const today = useToday();
const { items: pages } = usePublishedPages<{
  items?: Array<{ name?: string; hours?: WeekHours }>;
}>({ block: 'shops' });

const hours = computed(() => {
  const shops = pages.value.flatMap(({ data }) => data.items ?? []);
  const wanted = plain(props.shop);
  return (shops.find(({ name }) => plain(name) === wanted) ?? shops[0])?.hours;
});
const plain = (name: string | undefined): string => stripStega(name ?? '').trim();
const special = useSpecialDays();
const isWritten = computed(() => hours.value !== undefined && hasHours(hours.value));
const line = computed(() => {
  if (!isWritten.value && special.value.length === 0) return props.link.label || t('pages.shops');
  if (today.value === null || hours.value === undefined) return t('hours.link');
  const { date, weekday } = today.value;
  const other = special.value.find((day) => day.date === date);
  if (other === undefined && !isWritten.value) return t('hours.link');
  const text = other === undefined ? hours.value[weekday] : other.hours;
  if (authorText(text) === '') return t('hours.closed');
  return timesOf(text) === null ? t('hours.link') : t('hours.open', { hours: writtenHours(text) });
});
</script>

<template>
  <Link
    :href="link.href"
    :as="link.as"
    :underline="false"
    class="mid:text-base inline-flex min-h-11 items-center text-right text-[0.9375rem] font-medium text-balance"
    :classes="{ label: 'inline-flex items-center gap-2' }"
  >
    <EldraIcon :name="isWritten ? 'clock' : 'map-pin'" size="lg" class="tiny:hidden shrink-0" />{{
      line
    }}
  </Link>
</template>
