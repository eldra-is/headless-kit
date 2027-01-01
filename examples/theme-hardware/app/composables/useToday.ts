import { onMounted, ref, type Ref } from 'vue';
import { weekdayAt, type Weekday } from '../utils/openingHours';
import { useRegion } from './useRegionalFormat';

/** Today's weekday in the shop's own time zone: `null` in a page as it was built, which is for any day. */
export function useToday(): Ref<Weekday | null> {
  const timeZone = useRegion()?.timeZone;
  const today = ref<Weekday | null>(null);
  onMounted(() => (today.value = weekdayAt(new Date(), timeZone)));
  return today;
}
