import { onMounted, ref, type Ref } from 'vue';
import { weekdayOf, type Weekday } from '../utils/openingHours';
import { calendarDayIn, useRegion } from './useRegionalFormat';

export interface Today {
  /** `YYYY-MM-DD` */
  date: string;
  weekday: Weekday;
}

/** Today in the shop's own time zone: `null` in a page as it was built, which is for any day. */
export function useToday(): Ref<Today | null> {
  const region = useRegion();
  const today = ref<Today | null>(null);
  onMounted(() => {
    const timeZone = region?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    const date = calendarDayIn(new Date().toISOString(), timeZone).slice(0, 10);
    today.value = { date, weekday: weekdayOf(date) };
  });
  return today;
}
