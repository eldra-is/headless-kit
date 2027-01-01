import { onMounted, ref, type Ref } from 'vue';
import { dateAt, weekdayAt, type Weekday } from '../utils/openingHours';
import { useRegion } from './useRegionalFormat';

export interface Today {
  /** `YYYY-MM-DD` */
  date: string;
  weekday: Weekday;
}

/** Today in the shop's own time zone: `null` in a page as it was built, which is for any day. */
export function useToday(): Ref<Today | null> {
  const timeZone = useRegion()?.timeZone;
  const today = ref<Today | null>(null);
  onMounted(() => {
    const now = new Date();
    today.value = { date: dateAt(now, timeZone), weekday: weekdayAt(now, timeZone) };
  });
  return today;
}
