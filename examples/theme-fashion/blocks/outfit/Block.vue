<script setup lang="ts">
/** A picture of an outfit with a number on every piece, a row for each on wine red, and one button that puts
 *  them all in the cart. */
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { Button, EditorPlaceholder, Link, Price, Section, Select } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useAddTogether } from '../../app/composables/useAddTogether';
import { useBlockData } from '../../app/composables/useBlockData';
import { useCartNews } from '../../app/composables/useCartNews';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../app/composables/useStorefrontFeedback';
import { useUiId } from '../../app/composables/useUiId';
import { useMoney } from '../../app/storefront/money';
import { authorText } from '../../app/utils/authorText';
import { usePieces, type Piece } from './usePieces';
import { longWord } from '../../app/utils/longWord';

const MIN_PIECES = 2;

const props = defineProps<{ entry: EldraBlockEntry<'outfit'> }>();
const { data } = useBlockData(props, 'outfit');
const { t } = useI18n();
const editing = useEditing();
const money = useMoney();
const { cart, currency } = useStorefront();
const feedback = useStorefrontFeedback();
const addTogether = useAddTogether();
const news = useCartNews();
const uid = useUiId();
const headingId = `outfit-${uid}`;

const { pieces, chosen } = usePieces(
  () => data.value.items,
  () => data.value.collection
);
type State = 'refused' | 'left-out' | 'added';
/** What became of a piece, by the handle of its product. */
const states = reactive<Record<string, State | undefined>>({});
const stateOf = ({ product }: Piece): State | undefined => states[product.handle];
const counted = computed(() =>
  pieces.value.filter(
    (piece) => !piece.soldOut && stateOf(piece) !== 'left-out' && stateOf(piece) !== 'added'
  )
);
const missing = computed(() => counted.value.filter(({ variantId }) => variantId === null));
const total = computed(() =>
  money.format(
    counted.value.reduce((sum, { price }) => sum + price.amount, 0),
    counted.value[0]?.price.currency
  )
);

const pressed = ref(false);
const sentence = computed(() => {
  if (!pressed.value || missing.value.length === 0) return '';
  const choices = counted.value.filter(({ sizes }) => sizes.length > 0).length;
  if (missing.value.length === choices) return t('outfit.chooseSizes');
  return missing.value.length === 1 ? t('outfit.chooseOneMore') : t('outfit.chooseTheRest');
});
const isMissing = (piece: Piece): boolean => sentence.value !== '' && missing.value.includes(piece);

const active = ref<string | null>(null);
const root = ref<HTMLElement | null>(null);
async function focusPiece({ product }: Piece): Promise<void> {
  active.value = product.handle;
  await nextTick();
  const row = [...(root.value?.querySelectorAll<HTMLElement>('[data-piece]') ?? [])].find(
    ({ dataset }) => dataset.piece === product.handle
  );
  (row?.querySelector<HTMLElement>('[role=combobox]') ?? row?.querySelector('a'))?.focus();
}
function choose({ product }: Piece, size: string): void {
  chosen[product.handle] = size;
  if (states[product.handle] === 'refused') states[product.handle] = undefined;
}

const adding = ref(false);
async function add(): Promise<void> {
  if (adding.value || currency.pending.value) return;
  pressed.value = true;
  const refusedBefore = counted.value.find((piece) => stateOf(piece) === 'refused');
  const first = missing.value[0] ?? refusedBefore;
  if (first) return focusPiece(first);
  const wanted = [...counted.value];
  adding.value = true;
  const { added, gone, failure } = await addTogether(
    wanted.map(({ product, variantId }) => ({
      productId: product.productId,
      variantId: variantId!,
    }))
  );
  adding.value = false;
  for (const index of added) states[wanted[index]!.product.handle] = 'added';
  for (const index of gone) states[wanted[index]!.product.handle] = 'refused';
  if (failure) feedback.report(failure, { id: 'outfit' });
  if (gone.length > 0) return focusPiece(wanted[gone[0]!]!);
  if (!failure) done();
}
async function leaveOut(piece: Piece): Promise<void> {
  states[piece.product.handle] = 'left-out';
  await nextTick();
  if (counted.value.length === 0 && Object.values(states).includes('added')) done();
  else root.value?.querySelector<HTMLElement>('[data-add]')?.focus();
}
/** All that was wanted is in the cart, and the outfit can be bought again. */
function done(): void {
  for (const handle of Object.keys(states)) states[handle] = undefined;
  pressed.value = false;
  news.value = t('outfit.added');
  if (cart.drawerAvailable.value) cart.drawerOpen.value = true;
}
watch(
  () => pieces.value.map(({ product }) => product.handle).join(),
  () => {
    active.value = null;
  }
);

const sizeOptions = ({ sizes }: Piece) =>
  sizes.map(({ value, label, version }) => ({
    value,
    label: version?.buyable ? label : t('outfit.sizeSoldOut', { size: label }),
    disabled: version?.buyable !== true,
  }));
const PRICE = {
  current: 'text-body font-normal text-inherit!',
  compareAt: 'text-body text-inherit opacity-80',
};
</script>

<template>
  <Section
    v-if="pieces.length >= MIN_PIECES"
    spacing="none"
    :labelled-by="headingId"
    class="picture-part"
  >
    <div
      ref="root"
      class="outfit mid:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] grid gap-[var(--seam)]"
    >
      <div class="relative min-h-[var(--photo-outfit)] overflow-hidden">
        <UiImageSlot
          :picture="data.image"
          :alt="data.image?.altText"
          sizes="(min-width: 801px) 58vw, 100vw"
        />
        <template v-for="(piece, index) in pieces" :key="piece.product.handle">
          <Button
            v-if="piece.mark && data.image?.url"
            type="button"
            variant="ghost"
            :aria-pressed="active === piece.product.handle ? 'true' : 'false'"
            :aria-label="`${index + 1}. ${piece.product.title}`"
            class="mark absolute size-11 -translate-1/2 p-0 hover:bg-transparent"
            :style="{ left: `${piece.mark.x}%`, top: `${piece.mark.y}%` }"
            @click="focusPiece(piece)"
          >
            <span class="dot">{{ index + 1 }}</span>
          </Button>
        </template>
      </div>
      <div
        data-section="accent"
        class="outfit-list panel @container flex flex-col p-[var(--panel-pad)]"
      >
        <h2 :id="headingId" class="text-panel word-room mb-4" :style="longWord(data.heading)">
          <span>{{ data.heading }}</span>
        </h2>
        <ul class="mt-auto" @focusout="active = null">
          <li
            v-for="(piece, index) in pieces"
            :key="piece.product.handle"
            :data-piece="piece.product.handle"
            class="grid grid-cols-[min(5.5rem,24vw)_minmax(0,1fr)] items-center gap-x-[1.1rem] py-4 @sm:grid-cols-[5.5rem_minmax(0,1fr)_auto]"
            @focusin="active = piece.product.handle"
          >
            <span class="relative block h-29 overflow-hidden">
              <UiImageSlot
                :picture="piece.picture"
                tone="inset"
                :index="index"
                :share="3"
                sizes="88px"
              />
            </span>
            <div class="min-w-0">
              <h3 class="word-room font-medium" :style="longWord(piece.product.title)">
                <Link
                  :href="piece.product.url"
                  :as="EldraRouterLink"
                  class="underline-hover inline-block min-h-6 [overflow-wrap:anywhere]"
                  >{{ index + 1 }}. {{ piece.product.title }}</Link
                >
              </h3>
              <p v-if="stateOf(piece) === 'added'" class="mt-2">{{ t('cart.added') }}</p>
              <p v-else-if="stateOf(piece) === 'left-out'" class="mt-2 flex flex-wrap gap-x-3">
                {{ t('outfit.leftOut') }}
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  class="h-auto min-h-6 p-0 font-normal"
                  @click="states[piece.product.handle] = undefined"
                  >{{ t('cart.undo') }}</Button
                >
              </p>
              <p v-else-if="piece.soldOut" class="mt-2">{{ t('product.soldOut') }}</p>
              <template v-else>
                <p v-if="piece.sizes.length === 0" class="mt-2">{{ piece.oneSize }}</p>
                <Select
                  v-else
                  :model-value="chosen[piece.product.handle]"
                  :options="sizeOptions(piece)"
                  :placeholder="t('outfit.chooseSize')"
                  :aria-label="`${t('outfit.chooseSize')}: ${piece.product.title}`"
                  :invalid="isMissing(piece) || stateOf(piece) === 'refused'"
                  class="mt-2 w-40 max-w-full"
                  :classes="{
                    trigger: [
                      'h-auto min-h-11 w-full gap-2 border-current! bg-transparent px-3 text-inherit',
                      isMissing(piece) && 'outline-2 outline-offset-2 outline-current',
                    ]
                      .filter(Boolean)
                      .join(' '),
                    placeholder: 'text-inherit whitespace-normal',
                    value: 'text-inherit whitespace-normal',
                    chevron: 'text-inherit',
                  }"
                  @update:model-value="choose(piece, $event)"
                />
                <p
                  v-if="stateOf(piece) === 'refused'"
                  role="alert"
                  class="mt-2 flex flex-wrap items-center gap-x-3"
                >
                  {{ t('outfit.refused') }}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    class="h-auto min-h-6 p-0 font-normal"
                    @click="leaveOut(piece)"
                    >{{ t('outfit.leaveOut')
                    }}<span class="sr-only">: {{ piece.product.title }}</span></Button
                  >
                </p>
              </template>
            </div>
            <div class="max-@sm:pt-1 col-start-2 @sm:col-start-auto">
              <Price
                :amount="money.minor(piece.price.amount, piece.price.currency)"
                :compare-at="
                  piece.price.compareAt == null
                    ? null
                    : money.minor(piece.price.compareAt, piece.price.currency)
                "
                :currency="piece.price.currency"
                :classes="PRICE"
              />
            </div>
          </li>
        </ul>
        <p role="alert" class="not-empty:pt-2">
          <span v-if="sentence" class="flex items-center gap-1.5"
            ><EldraIcon name="alert-circle" size="sm" class="shrink-0" />{{ sentence }}</span
          >
        </p>
        <template v-if="counted.length > 0">
          <p aria-live="polite" class="flex flex-wrap justify-between gap-x-4 pt-5 pb-4">
            <span>{{
              counted.length === 1 ? t('outfit.one') : t('outfit.many', { count: counted.length })
            }}</span>
            <span class="font-medium">{{ total }}</span>
          </p>
          <Button
            type="button"
            variant="primary"
            size="lg"
            block
            data-add
            :loading="adding"
            keep-name-while-loading
            class="panel-button underline-hover"
            @click="add"
            >{{
              adding
                ? t('product.adding')
                : authorText(data.buttonLabel)
                  ? data.buttonLabel
                  : t('outfit.add')
            }}</Button
          >
        </template>
        <Button
          v-else
          variant="primary"
          size="lg"
          block
          :href="pieces[0]!.product.url"
          :as="EldraRouterLink"
          class="panel-button underline-hover mt-5"
          >{{ t('outfit.see', { product: pieces[0]!.product.title }) }}</Button
        >
      </div>
    </div>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('outfit.hintLabel')"
    :help="t('outfit.hintHelp')"
  />
</template>

<style scoped>
.dot {
  display: grid;
  width: 1.75rem;
  height: 1.75rem;
  place-items: center;
  border-radius: 50%;
  background: var(--color-background);
  color: var(--color-text);
  font-size: 0.8125rem;
}
.mark[aria-pressed='true'] .dot {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}
</style>
