<script setup lang="ts">
/** The name of a category or a collection in the largest letters, and the categories under it on a row that the
 *  list below shares (`main.css`, `.list-head`). */
import { computed } from 'vue';
import { EditorPlaceholder, Link, Section } from '@eldrajs/ui';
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

// Read once: a page does not turn into another page under its own blocks.
const { categoryPath, collectionHandle } = route;
const isCategory = computed(() => data.value.scope === 'category');
const collection = catalog.collection(
  computed(() =>
    data.value.scope === 'category' || data.value.scope === 'catalogue'
      ? null
      : selectorSlug(collectionSelector(data.value.collection, collectionHandle))
  )
).data;
const category = catalog.category(computed(() => (isCategory.value ? categoryPath : null))).data;
// A category with none under it shows the ones beside it, so the row leads on from every one of them.
const above = computed(() =>
  (category.value?.children ?? []).length === 0
    ? (categoryPath ?? '').split('/').slice(0, -1).join('/')
    : ''
);
const parent = catalog.category(
  computed(() => (isCategory.value && above.value !== '' ? above.value : null))
).data;

const title = computed(() => {
  if (data.value.title) return data.value.title;
  if (data.value.scope === 'catalogue') return t('pages.products');
  return isCategory.value ? category.value?.title : collection.value?.title;
});
const family = computed(() => {
  const head = parent.value ?? category.value;
  const children = head?.children ?? [];
  if (!head || children.length === 0) return [];
  return [
    { path: head.path, title: t('collection.all', { category: head.title }) },
    ...children.map(({ path, title: name }) => ({ path, title: name })),
  ];
});
</script>

<template>
  <Section
    v-if="title || editing"
    as="header"
    spacing="none"
    :labelled-by="headingId"
    class="page-head list-head"
  >
    <h1 v-if="title" :id="headingId" class="text-poster" :style="longWord(title)">{{ title }}</h1>
    <EditorPlaceholder
      v-else
      :id="headingId"
      inline
      :label="t('collection.titleHintLabel')"
      :help="t('collection.titleHintHelp')"
    />
    <nav v-if="family.length > 0" :aria-label="t('collection.subcategories')" class="list-family">
      <ul class="mid:flex-wrap flex gap-x-6">
        <li v-for="one in family" :key="one.path" class="shrink-0">
          <Link
            :href="categoryHref(one.path)"
            :as="EldraRouterLink"
            :aria-current="one.path === categoryPath ? 'page' : undefined"
            class="underline-hover text-muted aria-[current]:text-text inline-flex min-h-11 items-center aria-[current]:font-medium"
            >{{ one.title }}</Link
          >
        </li>
      </ul>
    </nav>
  </Section>
</template>
