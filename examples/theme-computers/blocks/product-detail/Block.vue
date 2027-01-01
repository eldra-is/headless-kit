<script setup lang="ts">
/** The product of the page: its pictures, then its name, its price, its versions, the button to buy it and
 *  where it can be had. */
import { computed, onMounted, ref, watch } from 'vue';
import { Button, Container, EditorPlaceholder, Link, Price, Section } from '@eldrajs/ui';
import { FieldVariantPicker, Form, type FormValues } from '@eldrajs/ui/vee-validate';
import { currencyTextAttributes, liveSoldAttributes, liveStateAttributes } from '@eldrajs/sdk/live';
import { renderRichTextDoc } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import CompareBox from '../../app/components/CompareBox.vue';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useHeart } from '../../app/composables/useHeart';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { useMoney } from '../../app/storefront/money';
import { describe } from '../../app/storefront/specs';
import { plainText } from '../../app/utils/plainText';
import { safeHref, searchQueryHref } from '../../app/utils/links';
import Gallery from './parts/Gallery.vue';
import PlacesStock from './parts/PlacesStock.vue';
import StickyBuyBar from './parts/StickyBuyBar.vue';
import { usePurchase } from './usePurchase';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'product-detail'> }>();
const { data } = useBlockData(props, 'product-detail');
const { t } = useI18n();
const editing = useEditing();
const { catalog, commerce, currency, history, route } = useStorefront();
const uid = useUiId();
const titleId = `product-${uid}`;

const handle = computed(() => plainText(data.value.productHandle) || route.productHandle);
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

const { add, busy, options, price, selection, soldOut, variantId, variantLabel } = usePurchase(
  () => product.value
);
// The maker has a line of its own over the name, so the name does not begin with it again.
const name = computed(() => {
  const { title = '', vendor } = product.value ?? {};
  return vendor && title.startsWith(`${vendor} `) ? title.slice(vendor.length + 1) : title;
});
const about = computed(
  () => describe(product.value?.descriptionDoc, product.value?.description ?? '').about
);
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
const start = computed<FormValues>(() =>
  Object.fromEntries(
    options.value.map(({ name }, index) => [optionPath(index), selection.value[name] ?? ''])
  )
);
function choose(name: string, value: unknown): void {
  if (typeof value === 'string') selection.value = { ...selection.value, [name]: value };
}

const Written = () => renderRichTextDoc(about.value, { safeHref, minHeadingLevel: 2 });

const heart = useHeart(() => product.value);

const buyRow = ref<HTMLElement | null>(null);
const PRICE = {
  current:
    'product-price text-amount text-text text-[2.375rem] leading-none tracking-[-0.02em] mid:text-[3rem] mid:leading-none',
  compareAt: 'text-lg font-medium',
};
const OPTION = {
  legend: 'text-base font-semibold mb-2',
  legendValue: 'sr-only',
  options: 'gap-2',
  option: 'group',
  radio:
    'option min-h-13 rounded-full px-[18px] mid:px-[22px] group-has-checked:bg-text group-has-checked:border-text',
  label: 'text-base font-semibold group-has-checked:text-background',
  soldOutLine: 'hidden',
};
</script>

<template>
  <template v-if="product">
    <Section
      as="section"
      spacing="none"
      :labelled-by="titleId"
      :aria-busy="refreshing ? 'true' : undefined"
    >
      <Container width="wide" class="mid:pt-4 pt-2 pb-[var(--eldra-section-md)]">
        <div
          class="wide:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)] wide:gap-14 mid:gap-10 grid grid-cols-1 items-start gap-6"
        >
          <Gallery :images="product.images" :title="product.title" />
          <div class="mid:gap-[22px] grid min-w-0 grid-cols-1 gap-5">
            <div>
              <p v-if="product.vendor" class="text-muted font-semibold">
                <Link
                  :href="searchQueryHref(product.vendor)"
                  :as="EldraRouterLink"
                  class="inline-block min-h-6 underline underline-offset-4"
                  >{{ product.vendor }}</Link
                >
              </p>
              <h1
                :id="titleId"
                class="product-name word-room mid:text-[3rem] text-[2.25rem] leading-none font-extrabold tracking-[-0.025em] break-words"
                :style="longWord(name)"
              >
                <span>{{ name }}</span>
              </h1>
            </div>
            <p v-if="marked || notSold" data-eldra-not-sold v-bind="notSoldLive" :hidden="!notSold">
              {{ notSoldText(currency.active.value ?? '') }}
            </p>
            <div
              v-if="price && (marked || !notSold)"
              class="flex flex-wrap items-baseline gap-x-2.5 gap-y-1"
              v-bind="soldLive(true)"
              :hidden="notSold"
              aria-live="polite"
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
              <small v-if="commerce?.taxInclusivePricing" class="text-muted text-[0.9375rem]">{{
                t('product.withVat')
              }}</small>
            </div>
            <Form
              :initial-values="start"
              :summary="false"
              :classes="{ fields: 'flex flex-col gap-5 mid:gap-[22px]' }"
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
                :classes="OPTION"
                @update:model-value="choose(option.name, $event)"
              />
              <div
                ref="buyRow"
                class="grid grid-cols-[minmax(0,1fr)_var(--eldra-control-height)] gap-2.5"
              >
                <Button
                  type="submit"
                  variant="primary"
                  :loading="busy"
                  :disabled="soldOut || notSold"
                  :label="buyLabel"
                  v-bind="availableLive"
                  class="underline-hover w-full font-bold"
                  >{{ buyLabel }}</Button
                >
                <Button
                  type="button"
                  variant="outline"
                  icon-only
                  :pressed="heart.saved.value"
                  :label="heart.label.value"
                  @click="heart.toggle()"
                >
                  <template #leadingIcon
                    ><EldraIcon
                      name="heart"
                      size="lg"
                      :class="heart.saved.value && '[&_path]:fill-current'"
                  /></template>
                </Button>
              </div>
            </Form>
            <CompareBox
              v-if="data.showCompare !== false"
              :handle="product.handle"
              :title="product.title"
              :image="product.featuredImage?.src ?? null"
              :label="t('compare.withOthers')"
            />
            <PlacesStock v-if="data.showLocations !== false" :variant-id="variantId" />
            <div v-if="about" class="prose-eldra"><Written /></div>
          </div>
        </div>
      </Container>
      <StickyBuyBar
        v-if="!soldOut && !notSold"
        :target="buyRow"
        :title="product.title"
        :meta="variantLabel ? `${variantLabel}, ${priceText}` : priceText"
        :label="buyLabel"
        :busy="busy"
        @add="add"
      />
    </Section>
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
