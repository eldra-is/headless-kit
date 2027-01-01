<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue';
import { Breadcrumb, Container, EditorPlaceholder } from '@eldrajs/ui';
import type { BreadcrumbItem } from '@eldrajs/ui';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { categoryHref, isInternalHref, safeHref } from '../../app/utils/links';

const props = defineProps<{ entry: EldraBlockEntry<'breadcrumbs'> }>();
const { data } = useBlockData(props, 'breadcrumbs');
const editing = useEditing();
const storefront = useStorefront();
const { t } = useI18n();

const showHome = computed(() => data.value.showHome !== false);
const fromProduct = computed(() => data.value.fromProduct !== false);
const fromCategory = computed(() => data.value.fromCategory !== false);
const homeLabel = computed(() => data.value.homeLabel || t('pages.home'));
const showCurrent = computed(() => data.value.showCurrent !== false);
const currentTitle = computed(() => data.value.currentTitle?.trim() ?? '');
const containerWidth = computed(() => data.value.container ?? 'wide');

const trailItems = computed<BreadcrumbItem[]>(() =>
  (data.value.trail ?? []).flatMap((level) => {
    const href = safeHref(level.href);
    if (href === null || !level.label) return [];
    return [{ label: level.label, href }];
  })
);

const routeProductHandle = storefront.route.productHandle;
const productHandle = computed<string | null>(() =>
  fromProduct.value ? routeProductHandle : null
);
const productResult = storefront.catalog.product(productHandle);

const routeCategoryPath = storefront.route.categoryPath;
const categoryPath = computed<string | null>(() => (fromCategory.value ? routeCategoryPath : null));
const categoryResult = storefront.catalog.category(categoryPath);

const productTrailItems = computed<BreadcrumbItem[]>(() =>
  (productResult.data.value?.categoryTrail ?? []).flatMap((level) => {
    const href = safeHref(level.href);
    if (href === null || !level.label) return [];
    return [{ label: level.label, href }];
  })
);

const categoryTrailItems = computed<BreadcrumbItem[]>(() =>
  (categoryResult.data.value?.ancestors ?? []).flatMap((ancestor) => {
    const href = safeHref(categoryHref(ancestor.path));
    return href === null || ancestor.title === '' ? [] : [{ label: ancestor.title, href }];
  })
);

const currentLabel = computed(() => currentTitle.value || (categoryResult.data.value?.title ?? ''));

const items = computed<BreadcrumbItem[]>(() => {
  const resolved: BreadcrumbItem[] = [];
  if (showHome.value) resolved.push({ label: homeLabel.value, href: '/' });
  resolved.push(...trailItems.value);
  resolved.push(...productTrailItems.value);
  resolved.push(...categoryTrailItems.value);
  if (showCurrent.value && currentLabel.value !== '') {
    resolved.push({ label: currentLabel.value });
  }
  return resolved;
});

const hasTrail = computed(() => items.value.length >= 2);

const linkAs = computed(() =>
  items.value.every((item) => item.href === undefined || isInternalHref(item.href))
    ? EldraRouterLink
    : undefined
);

const trailClasses = {
  link: 'text-text decoration-current',
  current: 'font-normal @content:truncate @content:max-w-[40ch]',
};

const breadcrumbRoot = ref<HTMLElement | null>(null);
const lastItemLabel = computed(() => items.value.at(-1)?.label ?? '');
watchEffect(() => {
  const currentEl = breadcrumbRoot.value?.querySelector('[data-part="current"]');
  currentEl?.setAttribute('title', lastItemLabel.value);
});
</script>

<template>
  <div v-if="hasTrail" class="bg-background text-text @container">
    <Container :width="containerWidth" class="pt-3">
      <div ref="breadcrumbRoot" class="contents">
        <Breadcrumb
          :items="items"
          :collapse-after="1"
          :keep-last="2"
          :link-as="linkAs"
          :classes="trailClasses"
          :structured-data="false"
        />
      </div>
    </Container>
  </div>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('breadcrumbs.hintLabel')"
    :help="t('breadcrumbs.hintHelp')"
  />
</template>
