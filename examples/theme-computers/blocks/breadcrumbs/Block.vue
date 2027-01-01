<script setup lang="ts">
/** The way back to the front page, by the category the page belongs under. */
import { computed } from 'vue';
import { Breadcrumb, Container, Section, type BreadcrumbItem } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useStorefront } from '../../app/composables/useStorefront';
import { pageName } from '../../app/composables/useThemeLinks';
import { authorText } from '../../app/utils/authorText';
import { categoryHref, safeHref } from '../../app/utils/links';

const props = defineProps<{ entry: EldraBlockEntry<'breadcrumbs'> }>();
const { data } = useBlockData(props, 'breadcrumbs');
const { t } = useI18n();
const { catalog, route } = useStorefront();

// Read once: a page does not turn into another page under its own blocks.
const { productHandle, categoryPath } = route;
const isProduct = computed(() => data.value.of === 'product');
const isCategory = computed(() => data.value.of === 'category');
const product = catalog.product(computed(() => (isProduct.value ? productHandle : null))).data;
const category = catalog.category(computed(() => (isCategory.value ? categoryPath : null))).data;

const above = computed<BreadcrumbItem[]>(() => {
  const trail =
    product.value?.categoryTrail ??
    category.value?.ancestors.map(({ title, path }) => ({
      label: title,
      href: categoryHref(path),
    })) ??
    [];
  return trail.flatMap(({ label, href }) => {
    const safe = safeHref(href);
    return safe === null || !label ? [] : [{ label, href: safe }];
  });
});
const current = computed(() => {
  const own = authorText(data.value.currentTitle);
  if (own !== '') return own;
  const page = pageName(route.path ?? '');
  return product.value?.title ?? category.value?.title ?? (page === undefined ? '' : t(page));
});
const items = computed<BreadcrumbItem[]>(() => [
  { label: t('pages.home'), href: '/' },
  ...above.value,
  ...(current.value === '' ? [] : [{ label: current.value }]),
]);

const CLASSES = {
  separator: "ms-1.5 me-0.5 text-muted [&>svg]:hidden before:content-['/'] before:opacity-70",
  link: 'text-muted underline underline-offset-[3px]',
  current:
    'text-muted font-normal truncate max-w-[min(40ch,calc(100vw-2*var(--eldra-gutter-mobile)-2rem))]',
};
</script>

<template>
  <Section v-if="items.length > 1" as="div" spacing="none"
    ><Container width="wide" class="mid:pt-5 pt-2">
      <Breadcrumb
        :items="items"
        :collapse-after="1"
        :keep-last="2"
        :link-as="EldraRouterLink"
        class="text-muted text-[0.9375rem]"
        :classes="CLASSES"
        :structured-data="false"
      /> </Container
  ></Section>
</template>
