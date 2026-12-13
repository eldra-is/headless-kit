import { onMounted, readonly, ref, type Ref } from 'vue';
import { takeListingQueryMark } from '@eldrajs/theme-core/listing-query';

/** What {@link useEldraListingArrival} returns. */
export interface EldraListingArrival {
  /**
   * True from mount while the page arrived with a listing query (`@eldrajs/theme-core`'s
   * `listing-query`) and the listing has not yet said its first read is in: the listing shows its
   * own loading state in place of the prerendered results for as long as this holds. Always false
   * during a server render and a hydrating client's first render, so both draw the same markup.
   */
  arriving: Readonly<Ref<boolean>>;
  /** The query keys the page was marked with; empty when it was not marked. */
  keys: Readonly<Ref<readonly string[]>>;
  /** The listing's first read after arrival is in (or there turned out to be none to make). */
  end(): void;
}

/**
 * A listing's side of arriving at a prerendered page with a query, for Vue. Call it in `setup()`.
 *
 * Once mounted it takes the page's mark: from then on `arriving` drives the listing's own skeleton
 * and the theme's CSS no longer hides anything. The listing calls `end()` when the read its query
 * asked for has answered, or when it knows there is none to make.
 */
export function useEldraListingArrival(): EldraListingArrival {
  const arriving = ref(false);
  const keys = ref<readonly string[]>([]);
  onMounted(() => {
    const marked = takeListingQueryMark();
    if (marked === null) return;
    keys.value = marked;
    arriving.value = true;
  });
  return {
    arriving: readonly(arriving),
    keys: readonly(keys) as Readonly<Ref<readonly string[]>>,
    end() {
      arriving.value = false;
    },
  };
}
