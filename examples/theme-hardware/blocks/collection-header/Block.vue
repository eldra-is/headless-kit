<script setup lang="ts">
/** The name of a department or a collection, and the departments under it. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { collectionSelector, selectorSlug } from '../../app/storefront/collectionSelector';
import { categoryHref } from '../../app/utils/links';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'collection-header'> }>();
const { data } = useBlockData(props, 'collection-header');
const editing = useEditing();
const { t } = useI18n();
const { catalog, route } = useStorefront();
const headingId = `collection-header-${useUiId()}`;

const isCategory = computed(() => data.value.scope === 'category');
const collection = catalog.collection(
  computed(() =>
    data.value.scope === 'category' || data.value.scope === 'catalogue'
      ? null
      : selectorSlug(collectionSelector(data.value.collection, route.collectionHandle))
  )
).data;
const category = catalog.category(
  computed(() => (isCategory.value ? route.categoryPath : null))
).data;

const title = computed(() => {
  if (data.value.title) return data.value.title;
  if (data.value.scope === 'catalogue') return t('pages.products');
  return isCategory.value ? category.value?.title : collection.value?.title;
});
const description = computed(() => (isCategory.value ? '' : collection.value?.description));
const children = computed(() => category.value?.children ?? []);
</script>

<template>
  <Section v-if="title || editing" as="header" spacing="none" :labelled-by="headingId" class="pt-0">
    <Container width="wide" class="pt-5">
      <h1
        v-if="title"
        :id="headingId"
        class="word-room text-h1 break-words"
        :style="longWord(title)"
      >
        <span>{{ title }}</span>
      </h1>
      <EditorPlaceholder
        v-else
        :id="headingId"
        inline
        :label="t('collection.titleHintLabel')"
        :help="t('collection.titleHintHelp')"
      />
      <p v-if="description" class="mt-4 max-w-[60ch] text-lg">{{ description }}</p>
      <nav v-if="children.length > 0" :aria-label="t('collection.subcategories')" class="mt-6">
        <ul
          class="scrollbar-hidden mid:mx-0 mid:flex-wrap mid:overflow-visible mid:p-0 -mx-4 flex gap-2 overflow-x-auto px-4 py-1"
        >
          <li v-for="child in children" :key="child.path" class="shrink-0">
            <Link :href="categoryHref(child.path)" :as="EldraRouterLink" class="pill">{{
              child.title
            }}</Link>
          </li>
        </ul>
      </nav>
    </Container>
  </Section>
</template>
