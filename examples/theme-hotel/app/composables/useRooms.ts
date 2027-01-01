import { usePublishedPages, type PublishedPage } from '@eldrajs/theme-vue';
import { computed, type ComputedRef } from 'vue';
import { authorText } from '../utils/authorText';

export type Room = PublishedPage<Partial<EldraBlockData['room']>>;

const FIELDS = [
  'name',
  'position',
  'guests',
  'size',
  'bed',
  'viewLabel',
  'price',
  'picture',
  'view',
] as const;

/** The hotel's rooms, read from the pages that hold a `room` block, in the order the merchant gave. */
export function useRooms(options: { excludeCurrent?: boolean } = {}): ComputedRef<Room[]> {
  const { items } = usePublishedPages<Partial<EldraBlockData['room']>>({
    block: 'room',
    fields: FIELDS,
    limit: 12,
    excludeCurrent: options.excludeCurrent,
  });
  return computed(() =>
    items.value
      .filter(({ data }) => authorText(data.name) !== '')
      .sort(
        (a, b) =>
          (a.data.position ?? 99) - (b.data.position ?? 99) ||
          authorText(a.data.name).localeCompare(authorText(b.data.name), 'is')
      )
  );
}
