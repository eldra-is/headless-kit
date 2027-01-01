import { computed, type ComputedRef } from 'vue';
import { usePublishedPages } from '@eldrajs/theme-vue';
import { specialDays, type SpecialDay } from '../utils/openingHours';
import { useRegion } from './useRegionalFormat';

type Entries = Parameters<typeof specialDays>[0];

/** The days with other hours that the site's pages with shops say, and the block's own before them: a
 *  merchant writes a holiday once. */
export function useSpecialDays(
  own: () => Entries | undefined = () => []
): ComputedRef<SpecialDay[]> {
  const timeZone = useRegion()?.timeZone;
  const { items: pages } = usePublishedPages<{ specialDays?: Entries }>({ block: 'shops' });
  return computed(() =>
    specialDays(
      [...(own() ?? []), ...pages.value.flatMap(({ data }) => data.specialDays ?? [])],
      timeZone
    )
  );
}
