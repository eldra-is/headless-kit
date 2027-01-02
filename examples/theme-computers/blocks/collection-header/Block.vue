<script setup lang="ts">
/** The name of a category or a collection, and the categories under it beside it. */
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

const title = computed(() => {
  if (data.value.title) return data.value.title;
  if (data.value.scope === 'catalogue') return t('pages.products');
  return isCategory.value ? category.value?.title : collection.value?.title;
});
const description = computed(() => (isCategory.value ? '' : collection.value?.description));
const children = computed(() => category.value?.children ?? []);
</script>

<template>
  <Section v-if="title || editing" as="header" spacing="none" :labelled-by="headingId">
    <Container width="wide" class="mid:pb-7 pt-3 pb-5">
      <div class="flex flex-wrap items-end justify-between gap-5">
        <h1
          v-if="title"
          :id="headingId"
          class="text-h1 word-room max-w-full min-w-0 grow basis-[min(100%,calc(var(--letters)*0.56em))] break-words"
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
        <nav v-if="children.length > 0" :aria-label="t('collection.subcategories')">
          <ul class="flex flex-wrap gap-2">
            <li v-for="child in children" :key="child.path">
              <Link :href="categoryHref(child.path)" :as="EldraRouterLink" class="pill">{{
                child.title
              }}</Link>
            </li>
          </ul>
        </nav>
      </div>
      <p v-if="description" class="mt-4 max-w-[60ch] text-lg">{{ description }}</p>
    </Container>
  </Section>
</template>
