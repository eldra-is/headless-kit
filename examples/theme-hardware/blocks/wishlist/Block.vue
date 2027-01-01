<script setup lang="ts">
/** What the visitor has saved with the heart. A built page is the same for everyone, so the list is read in
 *  the browser. */
import { computed, nextTick, ref, watch } from 'vue';
import {
  Button,
  Container,
  EditorPlaceholder,
  Section,
  Skeleton,
  VisuallyHidden,
} from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ProductGrid from '../../app/components/ProductGrid.vue';
import SilhouetteBand from '../../app/components/SilhouetteBand.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductCount } from '../../app/composables/useProductCount';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { useWishlist } from '../../app/composables/useWishlist';
import type { StorefrontProductListItem } from '../../app/storefront/types';

const props = defineProps<{ entry: EldraBlockEntry<'wishlist'> }>();
const { data } = useBlockData(props, 'wishlist');
const { t } = useI18n();
const editing = useEditing();
const headingId = `wishlist-${useUiId()}`;
const wishlist = useWishlist();
const countText = useProductCount();

// Only what has not been read is asked for, so taking one off the list reads nothing again.
const asked = ref<string[]>([]);
const known = ref(new Map<string, StorefrontProductListItem>());
const result = useStorefront().catalog.byHandles(asked);
watch(
  () => result.data.value,
  (items) => items?.forEach((item) => known.value.set(item.handle, item)),
  { immediate: true }
);
watch(
  () => wishlist.items.value,
  (handles) => {
    const missing = handles.filter((handle) => !asked.value.includes(handle));
    if (missing.length > 0) asked.value = [...asked.value, ...missing];
  },
  { immediate: true }
);
const { any: revalidating } = useRevalidating({ keys: () => result.revalidating.value });
const entries = useProductTiles(
  () => wishlist.items.value.flatMap((handle) => known.value.get(handle) ?? []),
  () => revalidating.value
);
const saved = computed(() => wishlist.count.value);
const reading = computed(
  () =>
    saved.value > 0 &&
    entries.value.length === 0 &&
    result.error.value === null &&
    (result.pending.value || result.loading.value)
);

const root = ref<HTMLElement | null>(null);
const announcement = ref('');
async function take(index: number): Promise<void> {
  const { item, product } = entries.value[index]!;
  wishlist.remove(item.handle, item.productId);
  announcement.value = t('wishlist.removedNamed', {
    title: product.title,
    count: countText(wishlist.count.value),
  });
  await nextTick();
  const buttons = root.value?.querySelectorAll<HTMLElement>('button[aria-pressed]') ?? [];
  const next = buttons[Math.min(index, buttons.length - 1)];
  (next ?? root.value?.querySelector<HTMLElement>('h1'))?.focus();
}
</script>

<template>
  <Section
    as="section"
    spacing="none"
    :labelled-by="headingId"
    class="pt-7 pb-[var(--eldra-section-md)]"
  >
    <Container width="wide">
      <div ref="root">
        <h1 :id="headingId" tabindex="-1" class="text-h1 outline-none">
          {{ data.heading || t('wishlist.title') }}
        </h1>
        <EditorPlaceholder
          v-if="editing"
          class="mt-6"
          :label="t('wishlist.editorHintLabel')"
          :help="t('wishlist.editorHintHelp')"
        />
        <VisuallyHidden as="p" role="status">{{ announcement }}</VisuallyHidden>
        <template v-if="entries.length > 0">
          <p class="mt-7 mb-6 font-bold">{{ countText(entries.length) }}</p>
          <ProductGrid :entries="entries" :label="t('wishlist.items')">
            <template #over="{ entry: saved, index }">
              <Button
                type="button"
                icon-only
                variant="outline"
                size="sm"
                :pressed="true"
                :label="t('wishlist.take', { title: saved.product.title })"
                class="bg-background absolute top-2 right-2 z-10"
                @click="take(index)"
              >
                <template #leadingIcon
                  ><EldraIcon name="heart" size="md" class="[&_path]:fill-current"
                /></template>
              </Button>
            </template>
          </ProductGrid>
        </template>
        <div v-else-if="reading" class="mt-7 grid grid-cols-2 gap-2" aria-hidden="true">
          <Skeleton v-for="n in Math.min(saved, 4)" :key="n" variant="media" ratio="1x1" />
        </div>
        <p v-else-if="result.error.value" role="status" class="mt-7">{{ t('storefront.error') }}</p>
        <SilhouetteBand v-else :title="t('wishlist.emptyTitle')" class="mt-7">
          <Button variant="primary" size="lg" href="/products" :as="EldraRouterLink">{{
            t('wishlist.continueShopping')
          }}</Button>
        </SilhouetteBand>
      </div>
    </Container>
  </Section>
</template>
