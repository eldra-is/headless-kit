<script setup lang="ts">
/** Products side by side: what each one costs, and what is the same and what is not. A phone shows two. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Button,
  Container,
  EditorPlaceholder,
  Link,
  Price,
  Section,
  Select,
  Skeleton,
  Switch,
} from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import NothingHere from '../../app/components/NothingHere.vue';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../app/composables/useStorefrontFeedback';
import { useUiId } from '../../app/composables/useUiId';
import { CATALOGUE_PATH } from '../../app/storefront/categories';
import {
  compareRows,
  isSame,
  MAX_COMPARED,
  MIN_COMPARED,
  type CompareRow,
} from '../../app/storefront/compare';
import { CART_ADD_TOAST_ID } from '../../app/storefront/feedback';
import { useMoney } from '../../app/storefront/money';
import { plainText } from '../../app/utils/plainText';
import { authorText } from '../../app/utils/authorText';
import { useCompared, type Compared } from './useCompared';
import { longWord } from '../../app/utils/longWord';

const PHONE = '(width < 40rem)';
const ON_A_PHONE = 2;

const props = defineProps<{ entry: EldraBlockEntry<'compare'> }>();
const { data } = useBlockData(props, 'compare');
const { t } = useI18n();
const editing = useEditing();
const headingId = `compare-${useUiId()}`;
const { cart } = useStorefront();
const feedback = useStorefrontFeedback();
const money = useMoney();
const { products, pending, stockPending, category, remove } = useCompared();

const isPhone = ref(false);
let query: MediaQueryList | undefined;
const measure = (): void => void (isPhone.value = query?.matches === true);
onMounted(() => {
  query = window.matchMedia?.(PHONE);
  measure();
  query?.addEventListener('change', measure);
});
onBeforeUnmount(() => query?.removeEventListener('change', measure));

/** Which products a phone shows, left and right. */
const sides = ref([0, 1]);
watch(
  () => products.value.length,
  () => (sides.value = [0, 1])
);
const shown = computed(() =>
  isPhone.value
    ? sides.value.flatMap((index) => products.value[index] ?? []).slice(0, ON_A_PHONE)
    : products.value
);
const choices = computed(() =>
  products.value.map(({ product }, index) => ({ value: String(index), label: product.title }))
);
function show(side: number, index: number): void {
  const other = sides.value[1 - side]!;
  const next = [...sides.value];
  // The one that is on the other side already changes places with this one.
  if (index === other) next[1 - side] = next[side]!;
  next[side] = index;
  sides.value = next;
}

const isComparing = computed(() => products.value.length >= MIN_COMPARED);
const canAddMore = computed(() => !isPhone.value && products.value.length < MAX_COMPARED);

const isOut = ({ stock, product }: Compared): boolean =>
  !product.available || stock?.available === false;
/** Where it can be had; `null` when that is not known. */
function placesOf(compared: Compared): string | null {
  if (isOut(compared)) return t('product.soldOut');
  const { stock } = compared;
  if (stock === undefined) return stockPending.value ? t('ui.loading') : null;
  if (stock.places.length === 0) return t('stock.in');
  const names = stock.places
    .filter(({ quantity }) => quantity > 0)
    .sort((a, b) => Number(a.isDefault) - Number(b.isDefault))
    .map(({ isDefault, name }) => (isDefault ? t('stock.online').toLowerCase() : name));
  const text = names.join(', ');
  return text === '' ? null : text.charAt(0).toUpperCase() + text.slice(1);
}
const rows = computed<CompareRow[]>(() => {
  const order = (data.value.rows ?? []).map(plainText).filter(Boolean);
  const places = shown.value.map(placesOf);
  return [
    ...compareRows(
      shown.value.map(({ specs }) => specs),
      order
    ),
    { label: t('stock.in'), values: places, same: isSame(places) },
  ];
});
const onlyDifferent = ref(false);
const visible = computed(() => rows.value.filter(({ same }) => !onlyDifferent.value || !same));

const isSold = ({ product }: Compared): boolean => product.price.soldInCurrency !== false;
/** One of several versions is chosen on the product's own page, never for the visitor. */
const hasVersions = ({ product }: Compared): boolean => (product.variants ?? []).length > 1;

const adding = ref<string | null>(null);
async function add({ product }: Compared): Promise<void> {
  if (adding.value !== null) return;
  adding.value = product.handle;
  const failure = await cart.add({
    productId: product.productId,
    variantId: product.variantId,
    quantity: 1,
  });
  adding.value = null;
  if (failure !== null) feedback.report(failure, { id: CART_ADD_TOAST_ID });
  else if (cart.drawerAvailable.value) cart.drawerOpen.value = true;
}

const root = ref<HTMLElement | null>(null);
/** The product that was just taken away, and where it stood: the address, and the list after it, follow later. */
let taken: { handle: string; index: number } | null = null;
function take(handle: string, index: number): void {
  taken = { handle, index };
  remove(handle);
}
watch(
  shown,
  (left) => {
    if (taken === null || left.some(({ product }) => product.handle === taken!.handle)) return;
    const buttons = root.value?.querySelectorAll<HTMLElement>('[data-take]') ?? [];
    const next = buttons[Math.min(taken.index, buttons.length - 1)];
    (next ?? root.value?.querySelector<HTMLElement>('h1'))?.focus();
    taken = null;
  },
  { flush: 'post' }
);
</script>

<template>
  <Section spacing="none">
    <Container width="wide" class="pt-3 pb-[var(--eldra-section-md)]">
      <div ref="root">
        <div class="mid:pb-7 flex flex-wrap items-end justify-between gap-5 pb-5">
          <h1 :id="headingId" tabindex="-1" class="text-h1 max-w-full break-words outline-none">
            {{ authorText(data.heading) || t('pages.compare') }}
          </h1>
          <Switch v-if="isComparing" v-model="onlyDifferent" class="min-h-11 items-center">{{
            t('compare.onlyDifferent')
          }}</Switch>
        </div>
        <p role="status" class="sr-only">
          {{
            isComparing && onlyDifferent
              ? t('compare.rowsShown', { shown: visible.length, all: rows.length })
              : ''
          }}
        </p>

        <div
          v-if="isComparing"
          class="wide:overflow-visible -mx-1 overflow-x-auto p-1"
          :tabindex="isPhone ? undefined : 0"
          role="region"
          :aria-labelledby="headingId"
        >
          <!-- The roles are named because a phone draws the rows as grids, which takes them away. -->
          <table role="table" class="cmp" :aria-labelledby="headingId">
            <thead role="rowgroup">
              <tr role="row">
                <td role="cell" class="mid:table-cell! hidden!" />
                <th
                  v-for="(compared, index) in shown"
                  :key="compared.product.handle"
                  role="columnheader"
                  scope="col"
                >
                  <Select
                    v-if="isPhone && products.length > ON_A_PHONE"
                    :model-value="String(sides[index])"
                    :options="choices"
                    :aria-label="index === 0 ? t('compare.left') : t('compare.right')"
                    class="mb-2.5"
                    :classes="{
                      trigger: 'h-12 gap-1 rounded-full ps-3 pe-2 text-[0.8125rem] font-semibold',
                    }"
                    @update:model-value="show(index, Number($event))"
                  />
                  <div class="relative">
                    <div class="bg-surface mid:h-[220px] relative mb-3.5 h-[150px] rounded-lg">
                      <UiImage
                        v-if="compared.product.featuredImage"
                        :src="compared.product.featuredImage.src"
                        alt=""
                        fill
                        sizes="(min-width: 640px) 242px, 50vw"
                        :classes="{
                          frame: 'bg-transparent',
                          media: 'object-contain p-[18px] mid:p-6',
                        }"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon-only
                      data-take
                      :label="t('compare.take', { product: compared.product.title })"
                      class="hover:bg-background mid:top-2 mid:right-2 absolute top-0.5 right-0.5 size-11"
                      @click="take(compared.product.handle, index)"
                    >
                      <template #leadingIcon><EldraIcon name="x" size="lg" /></template>
                    </Button>
                    <Link
                      :href="compared.product.url"
                      :as="EldraRouterLink"
                      class="font-heading word-room underline-hover mid:text-xl block text-[1.0625rem] leading-[1.2] font-bold"
                      :style="longWord(compared.product.title)"
                      ><span>{{ compared.product.title }}</span></Link
                    >
                    <p v-if="!isSold(compared)" class="text-muted mt-2 mb-3.5 text-[0.9375rem]">
                      {{ t('currency.notSoldIn', { currency: money.currency.value ?? '' }) }}
                    </p>
                    <Price
                      v-else
                      :amount="
                        money.minor(compared.product.price.amount, compared.product.price.currency)
                      "
                      :currency="compared.product.price.currency"
                      class="mt-2 mb-3.5"
                      :classes="{
                        current:
                          'text-amount text-text wide:text-[1.75rem] whitespace-nowrap text-[1.375rem]',
                      }"
                    />
                    <Button
                      v-if="hasVersions(compared)"
                      variant="outline"
                      :href="compared.product.url"
                      :as="EldraRouterLink"
                      class="underline-hover mid:w-auto mid:px-7 w-full px-2.5 font-bold"
                      >{{ t('compare.chooseVersion')
                      }}<span class="sr-only">: {{ compared.product.title }}</span></Button
                    >
                    <Button
                      v-else-if="isSold(compared)"
                      type="button"
                      variant="outline"
                      :loading="adding === compared.product.handle"
                      :disabled="isOut(compared)"
                      class="underline-hover mid:w-auto mid:px-7 w-full px-2.5 font-bold"
                      @click="add(compared)"
                      >{{ isOut(compared) ? t('product.soldOut') : t('desk.add')
                      }}<span class="sr-only">: {{ compared.product.title }}</span></Button
                    >
                  </div>
                </th>
                <td v-if="canAddMore" role="cell">
                  <Link
                    :href="category ?? CATALOGUE_PATH"
                    :as="EldraRouterLink"
                    class="border-border-strong underline-hover block h-[220px] rounded-lg border border-dashed font-bold"
                    :classes="{
                      label: 'flex h-full flex-col items-center justify-center gap-2.5',
                    }"
                    ><EldraIcon name="plus" size="lg" class="size-8" />{{ t('compare.more') }}</Link
                  >
                </td>
              </tr>
            </thead>
            <tbody role="rowgroup">
              <tr v-for="row in visible" :key="row.label" role="row" :class="row.same && 'same'">
                <th role="rowheader" scope="row">{{ row.label }}</th>
                <td v-for="(value, index) in row.values" :key="index" role="cell">
                  {{ value ?? t('compare.notGiven') }}
                </td>
                <td v-if="canAddMore" role="cell" />
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="pending" class="grid grid-cols-2 gap-4" aria-hidden="true">
          <Skeleton v-for="n in 2" :key="n" variant="media" ratio="4x3" class="rounded-lg" />
        </div>
        <template v-else>
          <EditorPlaceholder
            v-if="editing"
            class="mb-6"
            :label="t('compare.hintLabel')"
            :help="t('compare.hintHelp')"
          />
          <NothingHere :text="authorText(data.emptyText) || t('compare.empty')">
            <Button
              variant="primary"
              :href="category ?? CATALOGUE_PATH"
              :as="EldraRouterLink"
              class="underline-hover px-7 font-bold"
              >{{ t('desk.browse') }}</Button
            >
          </NothingHere>
        </template>
      </div>
    </Container>
  </Section>
</template>

<style scoped>
.cmp {
  display: block;
  width: 100%;
  text-align: left;
}
.cmp :is(th, td) {
  vertical-align: top;
  font-weight: 400;
}
.cmp :is(thead, tbody) {
  display: block;
}
.cmp tr {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 0.75rem;
}
.cmp :is(th, td) {
  min-width: 0;
  overflow-wrap: anywhere;
}
.cmp thead tr {
  padding-bottom: 1.125rem;
}
.cmp tbody tr {
  padding-block: 0.75rem;
  border-top: 1px solid var(--color-border);
}
.cmp tbody th {
  grid-column: 1 / 3;
  color: var(--color-muted);
  font-size: 0.875rem;
}
.cmp tbody td {
  font-weight: 700;
}
.cmp .same td {
  color: var(--color-muted);
  font-weight: 400;
}
@media (width >= 40rem) {
  .cmp {
    display: table;
    min-width: 900px;
    table-layout: fixed;
  }
  .cmp thead {
    display: table-header-group;
  }
  .cmp tbody {
    display: table-row-group;
  }
  .cmp tr {
    display: table-row;
  }
  .cmp thead :is(th, td) {
    padding: 0 1rem 1.75rem 0;
  }
  .cmp thead td:first-child {
    width: 184px;
  }
  .cmp tbody :is(th, td) {
    padding: 15px 1rem 15px 0;
    border-top: 1px solid var(--color-border);
    font-size: 1rem;
  }
}
@media (width > 68.75rem) {
  .cmp {
    min-width: 0;
  }
}
</style>
