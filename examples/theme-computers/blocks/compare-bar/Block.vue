<script setup lang="ts">
/** What has been chosen to compare, at the foot of the window until the list above it ends. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Button, Container, EditorPlaceholder } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useCompare } from '../../app/composables/useCompare';
import { useEditing } from '../../app/composables/useEditing';
import { useFootBar } from '../../app/composables/useFootBar';
import { compareHref, MIN_COMPARED } from '../../app/storefront/compare';
import { authorText } from '../../app/utils/authorText';
import { focusCompared } from '../../app/utils/focusCompared';

const props = defineProps<{ entry: EldraBlockEntry<'compare-bar'> }>();
const { data } = useBlockData(props, 'compare-bar');
const { t } = useI18n();
const editing = useEditing();
const { products, problem, handles, clear, startOver, dismiss } = useCompare();

const isOther = computed(() => problem.value?.kind === 'other-department');
const canCompare = computed(() => products.value.length >= MIN_COMPARED);
const message = computed(() => {
  if (isOther.value) return t('compare.startOverQuestion');
  if (problem.value?.kind === 'full') return t('compare.full');
  const count = products.value.length;
  return count === 1 ? t('compare.chosenOne') : t('compare.chosenMany', { count });
});

// The bar has a place of its own under the list. Until all of that place is in the window the bar is at
// the window's foot.
const GAP = 16;
/** A container outside a section has the gutter of a phone at every width. */
const GUTTER = 'mid:px-[var(--eldra-gutter-tablet)] wide:px-[var(--eldra-gutter-desktop)]';
const place = ref<HTMLElement | null>(null);
const floats = ref(false);
const bar = ref<HTMLElement | null>(null);
const { below, height } = useFootBar(
  'compare',
  computed(() => (floats.value ? bar.value : null)),
  GAP
);
let observer: IntersectionObserver | undefined;
function follow(): void {
  observer?.disconnect();
  if (place.value === null) floats.value = false;
  if (place.value === null || typeof IntersectionObserver === 'undefined') return;
  // All that is above the window counts as in it, so a jump past the place is seen too.
  observer = new IntersectionObserver(
    (entries) => {
      const { boundingClientRect, rootBounds } = entries.at(-1)!;
      floats.value = rootBounds !== null && boundingClientRect.bottom > rootBounds.bottom;
    },
    { rootMargin: `100000px 0px -${below.value + GAP}px`, threshold: [0, 1] }
  );
  observer.observe(place.value);
}
onMounted(() => watch([place, below], follow, { immediate: true, flush: 'post' }));
onBeforeUnmount(() => {
  observer?.disconnect();
  dismiss();
});

// These buttons take themselves away, so the focus goes to the box of a product first.
function clearAll(event: MouseEvent): void {
  focusCompared(handles.value, event);
  clear();
}
function beginAgain(event: MouseEvent): void {
  if (problem.value?.kind !== 'other-department') return;
  focusCompared([problem.value.product.handle], event);
  startOver();
}
</script>

<template>
  <Container
    v-if="products.length > 0"
    width="wide"
    data-section-bg="none"
    :class="GUTTER"
    class="mid:-mt-1 mid:pb-[var(--eldra-section-md)] pb-9"
  >
    <div
      ref="place"
      class="mid:min-h-20 min-h-[136px]"
      :style="floats && height > 0 ? { minHeight: `${height}px` } : undefined"
    >
      <div
        ref="bar"
        data-foot-bar
        :class="floats && 'z-sticky fixed inset-x-0'"
        :style="floats ? { bottom: `${below + GAP}px` } : undefined"
      >
        <Container :width="floats ? 'wide' : 'full'" :class="floats && GUTTER">
          <section
            :aria-label="t('pages.compare')"
            data-section="primary"
            class="bg-text text-background bar flex flex-wrap items-center gap-3 rounded-lg py-3 pr-3 pl-4"
          >
            <span
              v-for="{ handle, image } in products"
              :key="handle"
              class="bg-background mid:h-14 mid:w-16 block h-12 w-[52px] rounded-[12px] p-1.5"
            >
              <img v-if="image" :src="image" alt="" class="size-full object-contain" />
            </span>
            <p role="status" class="mid:ml-2 mid:mr-auto mid:flex-none flex-1 font-semibold">
              {{ message }}
            </p>
            <Button
              type="button"
              variant="link"
              class="bar-clear text-background mid:mr-1 min-h-11 px-2"
              @click="isOther ? dismiss() : clearAll($event)"
              >{{ isOther ? t('compare.cancel') : t('compare.clear') }}</Button
            >
            <Button
              v-if="isOther"
              type="button"
              variant="primary"
              class="go mid:w-auto underline-hover w-full px-7 font-bold"
              @click="beginAgain"
              >{{ t('compare.startOver') }}</Button
            >
            <Button
              v-else
              :type="canCompare ? undefined : 'button'"
              variant="primary"
              :href="canCompare ? compareHref(handles) : undefined"
              :as="canCompare ? EldraRouterLink : undefined"
              :aria-disabled="canCompare ? undefined : 'true'"
              class="go mid:w-auto underline-hover w-full px-7 font-bold"
              >{{ authorText(data.buttonLabel) || t('compare.add') }}</Button
            >
          </section>
        </Container>
      </div>
    </div>
  </Container>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('compare.barHintLabel')"
    :help="t('compare.barHintHelp')"
  />
</template>

<style>
/* Beside the filters the bar is as wide as the products. */
@media (width > 68.75rem) {
  body:has([data-filters-beside]) .bar {
    margin-left: 288px;
  }
}
</style>
