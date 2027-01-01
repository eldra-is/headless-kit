<script setup lang="ts">
/** The search field of the header, always open. Products and categories come up while the visitor types,
 *  in a panel as wide as the page. */
import { computed, onScopeDispose, ref, watch } from 'vue';
import { Button, SearchBar, type SearchBarPart, type SearchResults } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { iconComponent } from '../../../app/composables/iconComponent';
import { useProductCount } from '../../../app/composables/useProductCount';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useMoney } from '../../../app/storefront/money';
import { SUGGESTION_LIMIT } from '../../../app/storefront/types';
import { highlight } from '../../../app/utils/highlight';
import { safeHref, SEARCH_PATH } from '../../../app/utils/links';

const MIN_LETTERS = 2;
const WAIT_MS = 200;
const MAX_PRODUCTS = 3;

/** Whether the panel is open, which is when the header makes room for the field. */
const active = defineModel<boolean>('active', { required: true });
const props = defineProps<{
  /** Opened by its button in the small bar of a phone, which it gives back when it closes. */
  opened?: boolean;
}>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useI18n();
const storefront = useStorefront();
const activeLocale = useEldraLocale();
const money = useMoney();
const countText = useProductCount();

const text = ref(
  storefront.route.path?.endsWith(SEARCH_PATH) ? (storefront.route.query ?? '') : ''
);
const query = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
watch(text, (value) => {
  clearTimeout(timer);
  const wanted = value.trim();
  if (wanted.length < MIN_LETTERS) query.value = '';
  else timer = setTimeout(() => (query.value = wanted), WAIT_MS);
});
onScopeDispose(() => clearTimeout(timer));

const answer = storefront.search.run(query, SUGGESTION_LIMIT);
const asked = computed(() => text.value.trim().length >= MIN_LETTERS);
const settled = computed(
  () => query.value === text.value.trim() && answer.data.value?.query === query.value
);
const results = computed<SearchResults | undefined>(() => {
  if (!asked.value || !settled.value) return undefined;
  const { products, categories = [], total } = answer.data.value!;
  return {
    products: products.slice(0, MAX_PRODUCTS).flatMap((product) => {
      const href = safeHref(product.url);
      if (href === null) return [];
      return [
        {
          id: product.handle,
          title: product.title,
          href: activeLocale.path(href),
          image: product.featuredImage?.src,
          price:
            product.price === null || product.price.soldInCurrency === false
              ? undefined
              : money.format(product.price.amount, product.price.currency),
        },
      ];
    }),
    collections: categories.map(({ href, title }) => ({
      id: href,
      title,
      href: activeLocale.path(href),
    })),
    articles: [],
    pages: [],
    total: total + categories.length,
  };
});

const root = ref<HTMLElement | null>(null);
const inside = ref(false);
const dismissed = ref(false);
watch(text, () => (dismissed.value = false));
watch(
  () => inside.value && asked.value && !dismissed.value,
  (isOpen) => (active.value = isOpen)
);
/** On the page of a search the field already holds a word, which is looked up once it is wanted. */
function onFocusIn(): void {
  inside.value = true;
  if (asked.value) query.value = text.value.trim();
}
function onFocusOut(event: FocusEvent): void {
  if (!root.value?.contains(event.relatedTarget as Node | null)) inside.value = false;
}
function close(): void {
  if (props.opened) {
    dismissed.value = true;
    emit('leave');
    return;
  }
  // The button goes with the panel, so the field has the focus first.
  root.value?.querySelector('input')?.focus();
  dismissed.value = true;
}
function submit(): void {
  root.value?.querySelector('form')?.requestSubmit();
}

const CLASSES: Partial<Record<SearchBarPart, string>> = {
  leadingIcon: 'hidden',
  field:
    'search-box compact:h-11 h-13 bg-background ps-6 pe-28 font-body placeholder:text-muted focus:border-primary',
  clearButton: 'end-13 size-9',
  busy: 'end-23',
  panel: 'search-panel',
};
</script>

<template>
  <div
    ref="root"
    class="flex items-center gap-2"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @keydown.esc="close"
  >
    <div class="min-w-0 flex-1">
      <div class="relative">
        <Button
          type="button"
          variant="ghost"
          icon-only
          size="sm"
          :icon="iconComponent('search')"
          :label="t('searchBar.submit')"
          class="search-go text-primary compact:top-0 absolute end-1 top-1 z-10 size-11 hover:bg-transparent"
          @click="submit"
        />
      </div>
      <SearchBar
        v-model="text"
        pill
        size="lg"
        class="static!"
        :teleport="false"
        :action="activeLocale.path(SEARCH_PATH)"
        :label="t('searchBar.label')"
        :placeholder="t('searchBar.placeholder')"
        :results="dismissed ? undefined : results"
        :loading="active && !settled"
        :shortcut="false"
        :show-recent="false"
        :result-types="['products', 'collections']"
        :messages="{
          searchProducts: t('nav.products'),
          searchCollections: t('searchBar.categories'),
          searchAdvice: t('searchBar.noneText'),
          noResultsFor: () => t('searchBar.none'),
          ...(answer.data.value?.more && {
            resultsCount: (count: number) => countText(count, true),
          }),
          viewAllResults: () => t('searchBar.all', { query: text.trim() }),
        }"
        :classes="CLASSES"
      >
        <template #item="{ item, type }">
          <template v-if="type === 'products'">
            <span class="search-picture"
              ><img v-if="item.image" :src="item.image" alt="" class="size-full object-contain"
            /></span>
            <span class="min-w-0">
              <span class="font-heading block text-lg leading-[1.2] font-bold">
                <template v-if="highlight(item.title, query)"
                  >{{ highlight(item.title, query)!.before
                  }}<mark class="text-primary bg-transparent">{{
                    highlight(item.title, query)!.match
                  }}</mark
                  >{{ highlight(item.title, query)!.after }}</template
                ><template v-else>{{ item.title }}</template>
              </span>
              <span v-if="item.price" class="text-amount wide:mt-1.5 block text-[1.375rem]">{{
                item.price
              }}</span>
            </span>
          </template>
          <template v-else>{{ item.title }}</template>
        </template>
      </SearchBar>
    </div>
    <Button
      v-if="active || opened"
      type="button"
      variant="ghost"
      icon-only
      size="sm"
      :label="t('searchBar.close')"
      class="size-11 shrink-0"
      @mousedown.prevent
      @click="close"
    >
      <template #leadingIcon><EldraIcon name="x" size="lg" /></template>
    </Button>
  </div>
</template>

<style>
/* The package puts the panel under the field and as wide as it; here it is a part of the header. */
.search-panel[data-part='panel'] {
  position: absolute;
  inset: 100% 0 auto !important;
  width: auto !important;
  max-width: none !important;
  max-height: calc(100dvh - 5.5rem) !important;
  padding: 0.5rem var(--eldra-gutter-mobile) 2.25rem;
  border: 0;
  border-radius: 0 0 var(--eldra-radius-xl) var(--eldra-radius-xl);
  animation: none;
  @media (width < 40rem) {
    min-height: calc(100dvh - 5.5rem);
    border-radius: 0;
  }
}
.search-panel [data-part='listbox'] {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: 100%;
  max-width: calc(var(--eldra-container-wide) - 2 * var(--eldra-gutter-desktop));
  margin-inline: auto;
}
.search-panel [data-part='section'] {
  margin: 0;
  padding: 0;
  border: 0;
}
.search-panel [data-part='sectionHeading'] {
  min-height: 0;
  margin-bottom: 0.75rem;
  padding: 0;
  color: var(--color-text);
  font: 700 1.375rem/1.05 var(--eldra-font-heading);
  letter-spacing: 0;
  text-transform: none;
}
.search-panel [data-part='item'],
.search-panel [data-part='viewAll'] {
  min-height: 2.75rem;
  margin: 0;
  padding: 0;
  border-radius: var(--eldra-radius-md);
  background: none;
  font-weight: 600;
  font-size: 1rem;
}
.search-panel [data-part='itemArrow'] {
  display: none;
}
.search-panel [data-part='section']:first-child [role='presentation']:not([data-part]) {
  display: grid;
  gap: 0.625rem;
}
.search-panel .search-picture {
  display: block;
  flex: none;
  width: 84px;
  height: 76px;
  padding: 9px;
  border-radius: var(--eldra-radius-md);
  background: var(--color-surface);
}
.search-panel [class*='option-active'] .search-picture,
.search-panel [class*='option-active']:not(:has(.search-picture)) {
  outline: 3px solid var(--color-text);
  outline-offset: 3px;
}
.search-panel [data-part='section'] + [data-part='section'] [data-part='item'] + [data-part='item'],
.search-panel [data-part='viewAll'] {
  border-top: 1px solid var(--color-border);
  border-radius: 0;
}
@media (width > 68.75rem) {
  .search-panel[data-part='panel'] {
    padding-inline: var(--eldra-gutter-desktop);
  }
  .search-panel [data-part='listbox'] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    grid-template-rows: auto 1fr;
    gap: 1.5rem 3.5rem;
  }
  .search-panel [data-part='section']:first-child {
    grid-row: 1 / 3;
  }
  .search-panel [data-part='section'] + [data-part='section'],
  .search-panel [data-part='viewAll'] {
    grid-column: 2;
    align-self: start;
  }
  .search-panel
    [data-part='section']:first-child:has(.search-picture)
    [role='presentation']:not([data-part]) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
  }
  .search-panel [data-part='item']:has(.search-picture) {
    display: block;
    border-radius: var(--eldra-radius-lg);
  }
  .search-panel .search-picture {
    width: 100%;
    height: 176px;
    margin-bottom: 0.75rem;
    padding: 22px;
    border-radius: var(--eldra-radius-lg);
  }
}
</style>
