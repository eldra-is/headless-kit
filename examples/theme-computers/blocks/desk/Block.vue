<script setup lang="ts">
/**
 * The theme's front page: a desk with the shop's own products on it. A shelf under it has every one; a
 * press puts it on the desk or takes it off, the total follows, and one button puts the lot in the cart.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { Button, Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useNotAdded } from '../../app/composables/useNotAdded';
import { useProductCount } from '../../app/composables/useProductCount';
import { useStorefront } from '../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../app/composables/useStorefrontFeedback';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { CART_ADD_TOAST_ID } from '../../app/storefront/feedback';
import { useMoney } from '../../app/storefront/money';
import { CATALOGUE_PATH } from '../../app/storefront/categories';
import { authorText } from '../../app/utils/authorText';
import {
  addInTurn,
  afterAdding,
  MIN_ITEMS,
  openingState,
  readKept,
  toggled,
  totalOf,
  type DeskState,
} from './desk';
import { placeStyle } from './places';
import { useDeskProducts, type DeskProduct } from './useDeskProducts';

const props = defineProps<{ entry: EldraBlockEntry<'desk'> }>();
const { data } = useBlockData(props, 'desk');
const { t } = useI18n();
const editing = useEditing();
const headingId = `desk-${useUiId()}`;
const { cart, currency } = useStorefront();
const money = useMoney();
const countOf = useProductCount();
const feedback = useStorefrontFeedback();
const notAdded = useNotAdded();
const { themeLink } = useThemeLinks();

const { products, unclear, pending } = useDeskProducts(() => data.value.items);
const isSetUp = computed(() => products.value.length >= MIN_ITEMS);

const state = ref<DeskState>(openingState(products.value));
/** What this visitor chose, now or earlier; the shop's own choice until they have. */
const own = ref<string[] | null>(null);
watch([products, own], () => {
  if (state.value.status !== 'adding') state.value = openingState(products.value, own.value);
});
const storedAs = computed(() => `computers.desk.${props.entry.id}`);
onMounted(() => {
  try {
    own.value = readKept(sessionStorage.getItem(storedAs.value));
  } catch {
    own.value = null;
  }
});
function press(handle: string): void {
  const next = toggled(state.value, products.value, handle);
  if (next === state.value) return;
  keep(next.chosen);
}
function keep(chosen: string[]): void {
  own.value = chosen;
  try {
    sessionStorage.setItem(storedAs.value, JSON.stringify(chosen));
  } catch {
    // Without storage the choice lasts as long as the page.
  }
}

const isOn = (product: DeskProduct): boolean => state.value.chosen.includes(product.handle);
const total = computed(() => totalOf(state.value, products.value));
const totalText = computed(() => money.format(total.value.amount, products.value[0]?.currency));
const button = computed(() => {
  if (state.value.status === 'adding') return t('desk.adding');
  if (total.value.count === 0) return t('desk.pick');
  if (state.value.status === 'added') return t('desk.added');
  return authorText(data.value.buttonLabel) || t('desk.add');
});

let isHere = true;
onUnmounted(() => {
  isHere = false;
  notAdded.value = null;
});
function add(): Promise<void> {
  return put(products.value.filter((product) => !product.soldOut && isOn(product)));
}
async function put(things: DeskProduct[]): Promise<void> {
  if (things.length === 0 || state.value.status === 'adding' || currency.pending.value) return;
  state.value = { ...state.value, status: 'adding' };
  const failed = await addInTurn(
    things,
    async ({ productId, variantId }) =>
      (await cart.add({ productId, variantId, quantity: 1 })) === null
  );
  if (!isHere) {
    if (failed.length > 0) feedback.report(null, { id: CART_ADD_TOAST_ID });
    return;
  }
  const handles = (some: DeskProduct[]): string[] => some.map(({ handle }) => handle);
  state.value = afterAdding(state.value, handles(things), handles(failed));
  if (state.value.status === 'ready') keep(state.value.chosen);
  notAdded.value =
    failed.length === 0
      ? null
      : { names: failed.map(({ label }) => label), retry: () => put(failed) };
  if (cart.drawerAvailable.value) cart.drawerOpen.value = true;
  else if (failed.length > 0) feedback.report(null, { id: CART_ADD_TOAST_ID });
}

const browse = computed(
  () => themeLink(data.value.emptyLink) ?? { href: CATALOGUE_PATH, as: EldraRouterLink }
);
const browseLabel = computed(() => authorText(data.value.emptyLabel) || t('desk.browse'));
const SHAPES = ['a', 'b', 'c', 'd', 'e', 'f'];
</script>

<template>
  <Section
    spacing="none"
    as="section"
    :labelled-by="headingId"
    class="pb-[var(--eldra-section-md)]"
  >
    <Container width="wide" class="desk-room">
      <EditorPlaceholder
        v-if="editing && !isSetUp && !pending"
        class="mb-4"
        :label="t('desk.hintLabel')"
        :help="t('desk.hintHelp')"
      />
      <EditorPlaceholder
        v-if="editing && unclear.length > 0"
        class="mb-4"
        :label="t('desk.versionLabel')"
        :help="t('desk.versionHelp', { products: unclear.join(', ') })"
      />
      <div
        data-section="primary"
        class="desk bg-primary text-primary-contrast mid:mx-0 wide:grid wide:grid-cols-[332px_minmax(0,1fr)] wide:grid-rows-[auto_1fr_auto] -mx-1 flex flex-col overflow-hidden rounded-xl"
      >
        <h1
          :id="headingId"
          class="desk-heading text-poster wide:-mr-10 wide:max-w-none wide:pt-10 wide:pl-11 mid:px-7 mid:pt-8 wide:pr-0 max-w-full px-5 pt-7 break-words"
        >
          {{ authorText(data.heading) || t('desk.heading') }}
        </h1>

        <template v-if="isSetUp">
          <ul
            :aria-label="t('desk.shelf')"
            class="shelves mid:gap-2 mid:p-5 wide:grid-cols-8 tiny:grid-cols-2 wide:col-span-2 wide:row-start-3 order-2 grid w-full grid-cols-4 gap-1.5 px-2.5 pt-3.5"
          >
            <li v-for="product in products" :key="product.handle">
              <Button
                type="button"
                variant="ghost"
                :pressed="product.soldOut ? undefined : isOn(product)"
                :aria-disabled="product.soldOut ? 'true' : undefined"
                class="shelf group mid:min-h-[132px] mid:px-1.5 mid:pt-3 mid:pb-3.5 mid:rounded-[18px] mid:text-sm h-full min-h-[124px] w-full items-start rounded-[14px] border-0 px-0.5 pt-2.5 pb-2 text-xs leading-[1.3] font-semibold"
                :class="
                  isOn(product)
                    ? 'bg-background text-text hover:bg-background'
                    : 'bg-primary-soft text-primary-contrast hover:bg-primary-soft'
                "
                :classes="{ label: 'flex w-full flex-col items-center gap-0' }"
                @click="press(product.handle)"
              >
                <img
                  v-if="product.picture"
                  :src="product.picture"
                  alt=""
                  class="shelf-picture mid:h-[62px] mid:w-[66px] mb-1.5 h-12 w-[50px] object-contain"
                />
                <span
                  class="shelf-name line-clamp-2 max-w-full [overflow-wrap:anywhere] whitespace-normal decoration-2 underline-offset-[3px]"
                  :class="!product.soldOut && 'group-hover:underline'"
                  >{{ product.label }}</span
                >
                <span class="shelf-price font-heading mid:text-base text-sm font-bold"
                  ><span class="sr-only">{{ ' ' }}</span
                  >{{
                    product.soldOut
                      ? t('product.soldOut')
                      : money.format(product.price, product.currency)
                  }}</span
                >
                <span
                  v-if="!product.soldOut"
                  aria-hidden="true"
                  class="shelf-mark mid:top-2 mid:right-2 mid:size-[22px] absolute top-[5px] right-[5px] flex size-5 items-center justify-center rounded-full p-[3px] noscript:hidden [&_svg]:size-full [&_svg]:stroke-3"
                  :class="
                    isOn(product)
                      ? 'bg-primary text-primary-contrast'
                      : 'bg-primary-contrast text-primary'
                  "
                  ><EldraIcon :name="isOn(product) ? 'check' : 'plus'" size="md"
                /></span>
              </Button>
            </li>
          </ul>

          <div
            class="desk-sum wide:col-start-1 wide:row-start-2 wide:block wide:self-end wide:pr-0 wide:pb-5 wide:pl-11 mid:flex mid:items-end mid:justify-between mid:px-7 mid:pb-7 order-3 px-5 pt-[18px] pb-5"
          >
            <p aria-live="polite" class="text-[1.0625rem] leading-[1.3] font-medium">
              {{ total.count === 0 ? t('desk.empty') : countOf(total.count)
              }}<span class="sr-only">,{{ ' ' }}</span
              ><strong class="text-amount block text-[2.5rem] tracking-[-0.015em]">{{
                totalText
              }}</strong>
            </p>
            <Button
              type="button"
              variant="primary"
              :aria-disabled="total.count === 0 ? 'true' : undefined"
              class="go mid:w-auto mid:mt-0 wide:mt-4 underline-hover mt-3.5 w-full px-7 font-bold noscript:hidden"
              @click="add"
              >{{ button }}</Button
            >
            <Button
              :href="browse.href"
              :as="browse.as"
              variant="primary"
              class="go mid:w-auto wide:mt-4 mt-3.5 hidden w-full px-7 font-bold noscript:inline-flex"
              >{{ browseLabel }}</Button
            >
          </div>

          <!-- Last, since what lies here comes from a press above; the styles draw it under the heading. -->
          <div class="surface order-1">
            <EldraRouterLink
              v-for="product in products"
              :key="product.handle"
              :to="product.url"
              :aria-label="t('desk.view', { product: product.label })"
              class="thing eldra-focus"
              :class="{ tile: !product.isCutOut, off: !isOn(product) }"
              :style="placeStyle(product.place, product.isCutOut)"
            >
              <img v-if="product.picture" :src="product.picture" alt="" />
              <span v-else class="font-heading text-text text-lg leading-[1.2] font-bold">{{
                product.label
              }}</span>
            </EldraRouterLink>
          </div>
        </template>

        <template v-else>
          <div class="surface wide:mb-0" aria-hidden="true">
            <span
              v-for="one in SHAPES"
              :key="one"
              class="shape bg-primary-soft"
              :class="`shape-${one}`"
            />
          </div>
          <div
            class="desk-sum wide:col-start-1 wide:row-start-2 wide:self-end wide:pb-11 wide:pl-11 wide:pr-0 mid:px-7 mid:pb-7 px-5 pt-4 pb-5"
          >
            <Button
              v-if="!pending"
              :href="browse.href"
              :as="browse.as"
              variant="primary"
              class="go mid:w-auto underline-hover w-full px-7 font-bold"
              >{{ browseLabel }}</Button
            >
          </div>
        </template>
      </div>
    </Container>
  </Section>
</template>

<style scoped>
.surface {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  margin-top: 0.625rem;
}
.thing {
  position: absolute;
  left: var(--phone-left);
  top: var(--phone-top);
  width: var(--phone-width);
  border-radius: 12px;
  transition: visibility 0s;
}
.thing img {
  width: 100%;
  filter: drop-shadow(0 3px 3px color-mix(in srgb, var(--color-text) 45%, transparent));
  rotate: var(--turn);
  transition:
    opacity 0.18s,
    transform 0.18s;
}
.thing.tile {
  display: flex;
  aspect-ratio: var(--ratio);
  align-items: center;
  justify-content: center;
  padding: 14px;
  border-radius: 18px;
  background: var(--color-background);
  rotate: var(--turn);
}
.thing.tile img {
  height: 100%;
  object-fit: contain;
  filter: none;
  rotate: none;
}
.thing.off {
  visibility: hidden;
  transition: visibility 0s 0.18s;
}
.thing.off img {
  opacity: 0;
  transform: translateY(-14px);
}
.shape {
  position: absolute;
  border-radius: 28px;
}
.shape-a {
  left: 0;
  top: 38%;
  width: 21%;
  height: 34%;
  rotate: -5deg;
}
.shape-b {
  left: 25%;
  top: 60%;
  width: 42%;
  height: 31%;
  rotate: -1deg;
}
.shape-c {
  left: 71%;
  top: 58%;
  width: 20%;
  height: 32%;
  rotate: 5deg;
}
.shape-d {
  left: 25%;
  top: 12%;
  width: 19%;
  height: 36%;
  border-radius: 999px;
}
.shape-e {
  left: 49%;
  top: 8%;
  width: 14%;
  height: 44%;
  rotate: 10deg;
}
.shape-f {
  left: 69%;
  top: 13%;
  width: 27%;
  height: 30%;
  rotate: 3deg;
}
@media (width >= 40rem) {
  .surface {
    aspect-ratio: 15 / 8;
    margin-top: 0;
  }
  .thing {
    left: max(1%, var(--left));
    top: var(--top);
    width: var(--width);
  }
  .thing.tile {
    padding: 18px;
    border-radius: 24px;
  }
}
@media (width > 68.75rem) {
  .surface {
    grid-area: 1 / 2 / 3 / 3;
    aspect-ratio: auto;
    height: 480px;
  }
  .thing {
    left: var(--left);
  }
}
@media (prefers-reduced-motion: reduce) {
  .thing,
  .thing img,
  .thing.off {
    transition: none;
  }
}
</style>
