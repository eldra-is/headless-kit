<script setup lang="ts">
/** The product of the page: its pictures, and beside them its name, its price, its colours and sizes, and the
 *  button to buy it. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Accordion, AccordionItem, Button, EditorPlaceholder, Price, Section } from '@eldrajs/ui';
import { Form } from '@eldrajs/ui/vee-validate';
import { currencyTextAttributes, liveSoldAttributes, liveStateAttributes } from '@eldrajs/sdk/live';
import { EldraRichText, renderRichTextDoc } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useHeart } from '../../app/composables/useHeart';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { useMoney } from '../../app/storefront/money';
import { authorText } from '../../app/utils/authorText';
import { safeHref } from '../../app/utils/links';
import { plainText } from '../../app/utils/plainText';
import { picturesFor } from '../../app/utils/versions';
import { describe, type DescriptionPart } from './parts/describe';
import Gallery from './parts/Gallery.vue';
import SizeGuide from './parts/SizeGuide.vue';
import VersionPicker from './parts/VersionPicker.vue';
import { usePurchase } from './usePurchase';
import { longWord } from '../../app/utils/longWord';

const MAX_ROWS = 12;
const MAX_COLUMNS = 5;

const props = defineProps<{ entry: EldraBlockEntry<'product-detail'> }>();
const { data, entryId } = useBlockData(props, 'product-detail');
const { t } = useI18n();
const editing = useEditing();
const { catalog, currency, history, route } = useStorefront();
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

const { add, busy, options, price, selection, soldOut } = usePurchase(() => product.value);
const images = computed(() =>
  product.value === null ? [] : picturesFor(product.value, selection.value)
);
const words = computed(() =>
  describe(product.value?.descriptionDoc, product.value?.description ?? '')
);
const Written = ({ doc }: { doc: DescriptionPart['doc'] }) =>
  renderRichTextDoc(doc, { safeHref, minHeadingLevel: 3 });
Written.props = ['doc'];
const money = useMoney();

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
function choose(name: string, value: string): void {
  selection.value = { ...selection.value, [name]: value };
}
const form = ref<HTMLElement | null>(null);
/** The form moves focus to the first field that is not filled in, and a row of sizes has none to take. */
async function refused(): Promise<void> {
  await nextTick();
  form.value?.querySelector<HTMLElement>('[data-missing] input[type=radio]:not(:checked)')?.focus();
}

const guide = computed(() => {
  const columns = (data.value.sizeGuideColumns ?? []).slice(0, MAX_COLUMNS);
  const rows = (data.value.sizeGuideRows ?? [])
    .slice(0, MAX_ROWS)
    .map(({ cells }) => (cells ?? []).slice(0, MAX_COLUMNS))
    .filter((cells) => cells.some((cell) => authorText(cell)));
  return rows.length === 0 && !data.value.sizeGuideText ? null : { columns, rows };
});
const sizeIndex = computed(() => options.value.findLastIndex(({ isColour }) => !isColour));

const heart = useHeart(() => product.value);

// Details as tall as the window stay at its foot and shorter ones at its top, so no part of them is out of
// reach while the pictures pass.
const details = ref<HTMLElement | null>(null);
let observer: ResizeObserver | undefined;
watch(details, (element) => {
  observer?.disconnect();
  if (element === null || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(() =>
    element.style.setProperty('--details', `${element.offsetHeight}px`)
  );
  observer.observe(element);
});
onBeforeUnmount(() => observer?.disconnect());

const PRICE = {
  current: 'text-xl font-normal text-text!',
  compareAt: 'text-xl text-muted',
};
const COLOUR = {
  legend: 'text-body font-medium mb-2.5',
  legendValue: 'font-normal text-text',
  options: 'gap-2 -ml-1',
  radio: 'size-10 p-1',
  swatch: 'border-text/35',
  soldOutLine: 'inset-1 size-8',
};
const SIZE = {
  legend: 'text-body font-medium mb-2.5',
  legendValue: 'sr-only',
  options: 'sizes',
  option: 'group',
  radio:
    'w-full min-h-12 min-w-0 rounded-none border-0 bg-surface px-2 group-has-checked:bg-primary group-has-checked:text-primary-contrast',
  soldOutLine: 'hidden',
  label:
    'text-body group-has-[[data-part=soldOutLine]]:line-through group-hover:underlined group-has-checked:text-primary-contrast',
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
      <div class="wide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] mx-[var(--edge)] grid items-start">
        <Gallery :images="images" :title="product.title" />
        <div
          ref="details"
          class="details wide:px-[clamp(1.25rem,5vw,5.5rem)] wide:pb-12 min-w-0 px-[var(--gut)] pt-6 pb-4"
        >
          <h1
            :id="titleId"
            class="word-room mid:text-[2.5rem] text-[2.25rem] leading-[1.05] font-normal tracking-[-0.035em] [overflow-wrap:anywhere]"
            :style="longWord(product.title)"
          >
            <span>{{ product.title }}</span>
          </h1>
          <p
            v-if="marked || notSold"
            data-eldra-not-sold
            v-bind="notSoldLive"
            :hidden="!notSold"
            class="mt-2"
          >
            {{ notSoldText(currency.active.value ?? '') }}
          </p>
          <div
            v-if="price && (marked || !notSold)"
            class="mt-2"
            v-bind="soldLive(true)"
            :hidden="notSold"
            aria-live="polite"
          >
            <Price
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
          <div ref="form">
            <Form
              :summary="false"
              :classes="{ fields: 'flex flex-col gap-8' }"
              class="mt-8"
              @submit="add"
              @invalid="refused"
            >
              <template #default="{ errors }">
                <div
                  v-for="(option, index) in options"
                  :key="option.name"
                  class="relative"
                  :data-missing="errors[optionPath(index)] ? '' : undefined"
                >
                  <VersionPicker
                    :path="optionPath(index)"
                    :name="`${option.name}-${uid}`"
                    :legend="option.label"
                    :type="option.type"
                    :options="option.values"
                    :rules="option.isColour ? undefined : 'required'"
                    :rule-messages="{
                      required:
                        index === sizeIndex
                          ? t('product.chooseSize')
                          : t('product.chooseOption', { option: option.label.toLowerCase() }),
                    }"
                    :classes="option.type === 'swatches' ? COLOUR : SIZE"
                    :start="selection[option.name] ?? ''"
                    @choose="choose(option.name, $event)"
                  />
                  <div v-if="guide && index === sizeIndex" class="absolute top-0 right-0">
                    <SizeGuide
                      :heading="data.sizeGuideHeading || t('product.sizeGuide')"
                      :columns="guide.columns"
                      :rows="guide.rows"
                      :text="data.sizeGuideText"
                      :entry-id="entryId"
                    />
                  </div>
                  <p role="alert" class="not-empty:pt-2.5">
                    <span
                      v-if="errors[optionPath(index)]"
                      class="text-danger flex items-center gap-1.5 font-medium"
                      ><EldraIcon name="alert-circle" size="sm" class="shrink-0" />{{
                        errors[optionPath(index)]
                      }}</span
                    >
                  </p>
                </div>
                <div class="grid grid-cols-[minmax(0,1fr)_3.5rem] gap-1">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    :loading="busy"
                    :disabled="soldOut || notSold"
                    :label="buyLabel"
                    v-bind="availableLive"
                    class="underline-hover"
                    >{{ buyLabel }}</Button
                  >
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                    icon-only
                    :pressed="heart.saved.value"
                    :label="heart.label.value"
                    class="bg-surface size-14"
                    @click="heart.toggle()"
                  >
                    <template #leadingIcon
                      ><EldraIcon
                        name="heart"
                        size="lg"
                        :class="heart.saved.value && 'text-accent [&_path+path]:fill-current'"
                    /></template>
                  </Button>
                </div>
              </template>
            </Form>
          </div>
          <div class="mt-8 max-w-120">
            <div v-if="words.about" class="prose-eldra"><Written :doc="words.about" /></div>
            <Accordion v-if="words.parts.length > 0 || data.delivery" multiple class="folds mt-5">
              <AccordionItem
                v-for="part in words.parts"
                :key="part.title"
                :title="part.title"
                :heading-level="2"
                :classes="{ summary: 'fold', panel: 'fold-body', chevron: 'size-6' }"
              >
                <div class="prose-eldra"><Written :doc="part.doc" /></div>
              </AccordionItem>
              <AccordionItem
                v-if="data.delivery"
                :title="t('product.delivery')"
                :heading-level="2"
                :classes="{ summary: 'fold', panel: 'fold-body', chevron: 'size-6' }"
              >
                <EldraRichText
                  class="prose-eldra"
                  :entry-id="entryId"
                  field="delivery"
                  :doc="data.delivery"
                  api-id="product-detail"
                  :min-heading-level="3"
                />
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </div>
    </Section>
  </template>
  <Section v-else-if="status" spacing="none" class="page-head pb-24">
    <p role="status" class="text-muted">{{ status }}</p>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('product.hintLabel')"
    :help="t('product.hintHelp')"
  />
</template>

<style>
.sizes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(3.5rem, 1fr));
  gap: var(--seam);
}
.folds,
.folds > * {
  border: 0;
}
.fold {
  min-height: 3rem;
  padding: 0;
  font-weight: 500;
}
.fold [data-part='title'] {
  font-size: inherit;
}
.fold:hover [data-part='title'] {
  text-decoration: underline;
  text-underline-offset: 0.35em;
}
.fold-body {
  padding: 0 0 1rem;
}
@media (width > 1000px) {
  .details {
    position: sticky;
    top: min(
      calc(var(--eldra-header-height, 0px) + 1.5rem),
      calc(100dvh - var(--details, 1000rem))
    );
  }
}
</style>
