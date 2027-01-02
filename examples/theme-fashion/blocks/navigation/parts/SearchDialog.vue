<script setup lang="ts">
/** The search from the top of the window: a few words to start from and the newest products, then what is
 *  found while the visitor types. */
import { computed, onScopeDispose, ref, watch } from 'vue';
import { Button, Dialog, Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import BigSearch from '../../../app/components/BigSearch.vue';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../../app/components/UiImageSlot.vue';
import { useProductCount } from '../../../app/composables/useProductCount';
import { useProductTiles } from '../../../app/composables/useProductTiles';
import { useStorefront } from '../../../app/composables/useStorefront';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import { isInternalHref, safeHref } from '../../../app/utils/links';
import { useMoney } from '../../../app/storefront/money';
import { SUGGESTION_LIMIT } from '../../../app/storefront/types';
import type { ProductCardEntry } from '../../../app/storefront/toProductCard';

const MIN_LETTERS = 2;
const WAIT_MS = 200;
const SHOWN = 4;

const props = defineProps<{ terms: ThemeLink[] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const { catalog, search } = useStorefront();
const money = useMoney();
const countOf = useProductCount();

const text = ref('');
const query = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
watch(text, (value) => {
  clearTimeout(timer);
  const wanted = value.trim();
  if (wanted.length < MIN_LETTERS) query.value = '';
  else timer = setTimeout(() => (query.value = wanted), WAIT_MS);
});
watch(open, (isOpen) => {
  if (!isOpen) text.value = '';
});
onScopeDispose(() => clearTimeout(timer));

const asked = computed(() => text.value.trim().length >= MIN_LETTERS);
const answer = search.run(query, SUGGESTION_LIMIT);
const found = computed(() => {
  const answered = answer.data.value;
  return asked.value && answered !== null && answered.query === text.value.trim() ? answered : null;
});
// Nothing is read until somebody opens the panel.
const opened = ref(false);
watch(open, (isOpen) => (opened.value ||= isOpen));
const newest = catalog.products(
  computed(() => (opened.value ? { page: 1, pageSize: SHOWN, sort: 'newest' } : null))
);
const listed = useProductTiles(() =>
  asked.value ? found.value?.products : newest.data.value?.items
);
const products = computed(() => listed.value.slice(0, SHOWN));
/** The words to start from, then the pages that were found. */
const links = computed(() => {
  if (!asked.value) return props.terms;
  return [...(found.value?.pages ?? []), ...(found.value?.articles ?? [])]
    .flatMap(({ title, href }) => {
      const safe = safeHref(href);
      return safe === null
        ? []
        : [{ label: title, href: safe, as: isInternalHref(safe) ? EldraRouterLink : undefined }];
    })
    .slice(0, SHOWN);
});
/** Said in place of the products, when there are none to show. */
const sentence = computed(() => {
  if (!asked.value) return '';
  if (answer.error.value !== null) return t('storefront.error');
  return found.value?.products.length === 0 && links.value.length === 0 ? t('searchBar.none') : '';
});
const status = computed(
  () =>
    sentence.value ||
    (found.value?.products.length ? countOf(listed.value.length, found.value.more) : '')
);

const priceOf = ({ item: { price } }: ProductCardEntry): string =>
  price === null || price.soldInCurrency === false
    ? ''
    : money.format(price.amount, price.currency);
</script>

<template>
  <Dialog
    v-model="open"
    :aria-label="t('nav.search')"
    :close-button="false"
    class="top-sheet"
    :classes="{ panel: 'bg-background', body: 'p-0' }"
  >
    <div class="mid:pt-5 flex items-center gap-4 px-[var(--gut)] pt-2">
      <BigSearch v-model="text" autofocus />
      <Button
        type="button"
        variant="ghost"
        icon-only
        :label="t('searchBar.close')"
        class="-mr-4 size-11 shrink-0"
        @click="open = false"
      >
        <template #leadingIcon><EldraIcon name="x" size="md" /></template>
      </Button>
    </div>
    <p role="status" class="sr-only">{{ status }}</p>
    <div
      class="mid:gap-8 mid:pt-8 mid:min-h-[31rem] mx-[var(--beside)] grid content-start gap-6 pt-5"
      :class="links.length > 0 && 'mid:grid-cols-[minmax(0,3fr)_minmax(0,9fr)]'"
    >
      <ul v-if="links.length > 0" class="pl-[var(--margin)]">
        <li v-for="(link, nth) in links" :key="nth">
          <Link
            :href="link.href"
            :as="link.as"
            class="search-term inline-flex min-h-12 items-center text-[1.75rem] leading-[1.45] tracking-[-0.025em] no-underline hover:underline hover:underline-offset-[0.2em]"
            >{{ link.label }}</Link
          >
        </li>
      </ul>
      <p
        v-if="sentence"
        aria-hidden="true"
        class="pl-[var(--margin)] text-[1.75rem] tracking-[-0.025em]"
      >
        {{ sentence }}
      </p>
      <ul
        v-else
        :aria-label="t('pages.products')"
        class="search-found mid:grid-cols-4 max-mid:ml-[calc(var(--edge)-var(--beside))] mr-[calc(var(--edge)-var(--beside))] grid grid-cols-2 content-start gap-[var(--seam)]"
      >
        <li v-for="(entry, index) in products" :key="entry.item.handle">
          <Link
            :href="entry.item.url"
            :as="entry.internal ? EldraRouterLink : undefined"
            class="group block pb-5 no-underline"
            :classes="{ label: 'grid' }"
          >
            <span class="search-photo mid:h-88 relative mb-3 block h-60">
              <UiImageSlot
                :picture="
                  entry.item.featuredImage ? { url: entry.item.featuredImage.src } : undefined
                "
                :index="index"
                :share="SHOWN"
                sizes="(min-width: 801px) 20vw, 50vw"
              />
            </span>
            <span
              class="px-[var(--under-small)] font-medium group-hover:underline group-hover:underline-offset-[0.35em]"
              >{{ entry.item.title }}</span
            >
            <span class="px-[var(--under-small)]">{{
              entry.item.available ? priceOf(entry) : t('product.soldOut')
            }}</span>
          </Link>
        </li>
      </ul>
    </div>
  </Dialog>
</template>
