<script setup lang="ts">
/** The product of the page: pictures on the left, the price and the button to buy it on the right, how many
 *  each shop has, and under them what is written about it. */
import { computed, onMounted, ref, watch } from 'vue';
import {
  Button,
  Container,
  EditorPlaceholder,
  FieldWrapper,
  Price,
  Section,
  useToast,
} from '@eldrajs/ui';
import {
  FieldQuantityStepper,
  FieldVariantPicker,
  Form,
  type FormValues,
} from '@eldrajs/ui/vee-validate';
import { currencyTextAttributes, liveSoldAttributes, liveStateAttributes } from '@eldrajs/sdk/live';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { useWishlist } from '../../app/composables/useWishlist';
import { WISHLIST_TOAST_ID } from '../../app/storefront/feedback';
import { useMoney } from '../../app/storefront/money';
import { authorText } from '../../app/utils/authorText';
import About from './parts/About.vue';
import Gallery from './parts/Gallery.vue';
import StickyBuyBar from './parts/StickyBuyBar.vue';
import StoreStock from './parts/StoreStock.vue';
import { usePurchase } from './usePurchase';

const props = defineProps<{ entry: EldraBlockEntry<'product-detail'> }>();
const { data } = useBlockData(props, 'product-detail');
const { t } = useI18n();
const editing = useEditing();
const { catalog, currency, history, route } = useStorefront();
const uid = useUiId();
const titleId = `product-${uid}`;

const handle = computed(() => authorText(data.value.productHandle) || route.productHandle);
const result = catalog.product(handle);
const product = computed(() => result.data.value);
const status = computed(() => {
  if (handle.value === null || product.value !== null) return null;
  if (result.error.value !== null) return t('storefront.error');
  return result.pending.value || result.loading.value
    ? t('storefront.loading')
    : t('storefront.notFound');
});
const { price: priceRevalidating, refreshing } = useRevalidating({
  keys: () => result.revalidating.value,
  refreshing: () => (result.loading.value && product.value !== null) || currency.pending.value,
});
onMounted(() =>
  watch(handle, (seen) => seen !== null && history.recordView(seen), { immediate: true })
);

const { add, busy, max, options, price, quantity, selection, soldOut, variantId, variantLabel } =
  usePurchase(() => product.value);
const money = useMoney();
const priceText = computed(() =>
  price.value === null ? '' : money.format(price.value.amount, price.value.currency)
);
const buyLabel = computed(() => (soldOut.value ? t('product.soldOut') : t('product.addToCart')));
const availableLive = computed(() =>
  liveStateAttributes({
    kind: 'product',
    id: product.value?.productId ?? '',
    field: 'available',
    state: !soldOut.value,
  })
);

// A shop that sells in several currencies has one built page for them all: a site router shows the price
// or the line that says the product is not sold in the visitor's.
const notSold = computed(() => product.value?.price.soldInCurrency === false);
const marked = computed(() => currency.offered.value.length > 1);
const soldLive = (when: boolean): Record<string, string> =>
  marked.value
    ? liveSoldAttributes({ kind: 'product', id: product.value?.productId ?? '', when })
    : {};
const notSoldText = (code: string): string => t('currency.notSoldInLong', { currency: code });
const notSoldLive = computed(() =>
  marked.value
    ? {
        ...soldLive(false),
        ...currencyTextAttributes(
          Object.fromEntries(currency.offered.value.map((code) => [code, notSoldText(code)]))
        ),
      }
    : {}
);

const optionPath = (index: number): string => `option${index}`;
const start = computed<FormValues>(() => ({
  ...Object.fromEntries(
    options.value.map(({ name }, index) => [optionPath(index), selection.value[name] ?? ''])
  ),
  quantity: quantity.value,
}));
function choose(name: string, value: unknown): void {
  if (typeof value === 'string') selection.value = { ...selection.value, [name]: value };
}

const wishlist = useWishlist();
const toast = useToast();
const activeLocale = useEldraLocale();
const saved = computed(() => handle.value !== null && wishlist.has(handle.value));
function toggleSaved(): void {
  if (handle.value === null) return;
  const isSaved = wishlist.toggle(handle.value, product.value?.productId);
  toast.show({
    id: WISHLIST_TOAST_ID,
    title: isSaved ? t('wishlist.saved') : t('wishlist.removed'),
    action: isSaved
      ? { label: t('wishlist.view'), href: activeLocale.path('/wishlist') }
      : undefined,
  });
}

const buyRow = ref<HTMLElement | null>(null);
const PRICE = {
  current: 'text-price text-[2.75rem] leading-none',
  compareAt: 'text-lg font-medium',
};
</script>

<template>
  <template v-if="product">
    <Section
      as="section"
      spacing="none"
      :labelled-by="titleId"
      :aria-busy="refreshing ? 'true' : undefined"
      class="pt-4"
    >
      <Container width="wide" class="pb-[var(--eldra-section-md)]">
        <div class="wide:grid-cols-[minmax(0,1fr)_440px] wide:gap-14 grid items-start gap-10">
          <Gallery :images="product.images" :title="product.title" />
          <div class="min-w-0">
            <h1
              :id="titleId"
              class="mid:text-[3rem] tiny:text-[2.25rem] text-[2.5rem] leading-none font-extrabold tracking-[-0.02em] break-words"
            >
              {{ product.title }}
            </h1>
            <p
              v-if="marked || notSold"
              class="mt-6"
              data-eldra-not-sold
              v-bind="notSoldLive"
              :hidden="!notSold"
            >
              {{ notSoldText(currency.active.value ?? '') }}
            </p>
            <div
              v-if="price && (marked || !notSold)"
              class="mt-6"
              v-bind="soldLive(true)"
              :hidden="notSold"
            >
              <Price
                class="gap-x-3.5"
                :amount="money.minor(price.amount, price.currency)"
                :compare-at="
                  price.compareAt == null ? null : money.minor(price.compareAt, price.currency)
                "
                :list-price="
                  price.listPrice == null ? null : money.minor(price.listPrice, price.currency)
                "
                :currency="price.currency"
                :revalidating="priceRevalidating"
                :classes="PRICE"
                :live-id="product.productId"
              />
            </div>
            <Form
              :initial-values="start"
              :summary="false"
              class="mt-7"
              :classes="{ fields: 'flex flex-col gap-7' }"
              @submit="add"
            >
              <FieldVariantPicker
                v-for="(option, index) in options"
                :key="option.name"
                :path="optionPath(index)"
                :name="`${option.name}-${uid}`"
                :legend="option.label"
                :type="option.type"
                :options="option.values"
                :classes="{
                  legend: 'text-base font-bold',
                  radio: 'min-h-12 rounded-full px-[22px] font-semibold',
                }"
                @update:model-value="choose(option.name, $event)"
              />
              <div ref="buyRow" class="flex flex-wrap items-center gap-2">
                <FieldWrapper
                  :label="t('product.quantity')"
                  class="shrink-0"
                  :classes="{ label: 'sr-only' }"
                >
                  <FieldQuantityStepper
                    name="quantity"
                    :max="max"
                    :disabled="soldOut"
                    :classes="{
                      decrease: 'h-13 w-11 aspect-auto',
                      increase: 'h-13 w-11 aspect-auto',
                      input: 'h-13 w-8 font-bold',
                    }"
                    @update:model-value="typeof $event === 'number' && (quantity = $event)"
                  />
                </FieldWrapper>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  :loading="busy"
                  :disabled="soldOut || notSold"
                  :label="buyLabel"
                  v-bind="availableLive"
                  class="mid:order-none mid:w-auto mid:flex-1 order-3 w-full font-bold"
                  >{{ buyLabel }}</Button
                >
                <Button
                  v-if="data.showWishlist !== false"
                  type="button"
                  variant="outline"
                  size="lg"
                  icon-only
                  :pressed="saved"
                  :label="saved ? t('product.removeFromWishlist') : t('product.saveToWishlist')"
                  class="mid:ml-0 ml-auto shrink-0"
                  @click="toggleSaved"
                >
                  <template #leadingIcon
                    ><EldraIcon name="heart" size="lg" :class="saved && '[&_path]:fill-current'"
                  /></template>
                </Button>
              </div>
            </Form>
            <StoreStock v-if="data.showStores !== false" :variant-id="variantId" class="mt-7" />
          </div>
        </div>
      </Container>
      <StickyBuyBar
        v-if="!soldOut && !notSold"
        :target="buyRow"
        :title="product.title"
        :meta="
          variantLabel
            ? t('product.quickAddMeta', { variant: variantLabel, price: priceText })
            : priceText
        "
        :label="buyLabel"
        :busy="busy"
        @add="add"
      />
    </Section>
    <About :product="product" />
  </template>
  <Section v-else-if="status" spacing="none" class="py-16">
    <Container width="wide">
      <p role="status" class="text-muted">{{ status }}</p>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('product.hintLabel')"
    :help="t('product.hintHelp')"
  />
</template>
