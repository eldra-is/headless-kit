import { computed, nextTick, ref, toValue, type MaybeRefOrGetter, type Ref } from 'vue';

/** A list that shows a few more at a time; the focus goes to the first one that came. */
export function useShowMore<T>(
  all: Ref<readonly T[]>,
  step: MaybeRefOrGetter<number>,
  list: Ref<HTMLElement | null>
) {
  const steps = ref(1);
  const added = ref(0);
  const limit = computed(() => toValue(step) * steps.value);
  return {
    visible: computed(() => all.value.slice(0, limit.value)),
    hasMore: computed(() => all.value.length > limit.value),
    added,
    async showMore(): Promise<void> {
      const before = Math.min(limit.value, all.value.length);
      steps.value += 1;
      added.value = Math.min(limit.value, all.value.length) - before;
      await nextTick();
      list.value?.querySelectorAll<HTMLElement>('[data-story] a')[before]?.focus();
    },
  };
}
