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
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import NothingHere from '../../app/components/NothingHere.vue';
import ProductGrid from '../../app/components/ProductGrid.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductCount } from '../../app/composables/useProductCount';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { useWishlist } from '../../app/composables/useWishlist';
import { CATALOGUE_PATH } from '../../app/storefront/categories';
import type { StorefrontProductListItem } from '../../app/storefront/types';
import { authorText } from '../../app/utils/authorText';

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
// The heart on a product takes it off the list, so focus goes to the one that takes its place.
watch(
  () => entries.value.map(({ item }) => item.title),
  async (now, before) => {
    const index = before.findIndex((title) => !now.includes(title));
    if (index === -1 || now.length >= before.length) return;
    announcement.value = t('wishlist.removedNamed', {
      title: before[index]!,
      count: countText(now.length),
    });
    await nextTick();
    const hearts = root.value?.querySelectorAll<HTMLElement>('button[aria-pressed]') ?? [];
    const next = hearts[Math.min(index, hearts.length - 1)];
    (next ?? root.value?.querySelector<HTMLElement>('h1'))?.focus();
  }
);
</script>

<template>
  <Section as="section" spacing="none" :labelled-by="headingId">
    <Container width="wide" class="pt-3 pb-[var(--eldra-section-md)]">
      <div ref="root">
        <h1 :id="headingId" tabindex="-1" class="text-h1 mid:pb-7 pb-5 break-words outline-none">
          {{ authorText(data.heading) || t('wishlist.title') }}
        </h1>
        <EditorPlaceholder
          v-if="editing"
          class="mb-6"
          :label="t('wishlist.editorHintLabel')"
          :help="t('wishlist.editorHintHelp')"
        />
        <VisuallyHidden as="p" role="status">{{ announcement }}</VisuallyHidden>
        <template v-if="entries.length > 0">
          <p class="mb-5 font-semibold">{{ countText(entries.length) }}</p>
          <ProductGrid :entries="entries" :label="t('wishlist.items')" />
        </template>
        <div
          v-else-if="reading"
          class="mid:grid-cols-3 wide:grid-cols-4 grid grid-cols-2 gap-4"
          aria-hidden="true"
        >
          <Skeleton
            v-for="n in Math.min(saved, 4)"
            :key="n"
            variant="media"
            ratio="1x1"
            class="rounded-lg"
          />
        </div>
        <p v-else-if="result.error.value" role="status">{{ t('storefront.error') }}</p>
        <NothingHere v-else :text="t('wishlist.emptyText')">
          <Button
            variant="primary"
            :href="CATALOGUE_PATH"
            :as="EldraRouterLink"
            class="underline-hover px-7 font-bold"
            >{{ t('desk.browse') }}</Button
          >
        </NothingHere>
      </div>
    </Container>
  </Section>
</template>
