<script setup lang="ts">
/** The products in the cart: on the page with how many of each to change, in the drawer only what they are. */
import { nextTick, ref } from 'vue';
import { Button, Link, Price, QuantityStepper, VisuallyHidden, useToast } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../../app/components/UiImageSlot.vue';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../../app/composables/useStorefrontFeedback';
import { useMoney } from '../../../app/storefront/money';
import type { StorefrontCartLine } from '../../../app/storefront/types';

const SAVE_AFTER_MS = 400;

const props = defineProps<{ lines: StorefrontCartLine[]; compact?: boolean }>();
/** A line is about to go: the page puts focus on its own words when it was the last one. */
const emit = defineEmits<{ removing: [] }>();
const { t } = useI18n();
const money = useMoney();
const cart = useStorefront().cart;
const toast = useToast();
const feedback = useStorefrontFeedback();

const nameOf = ({ title, variantLabel }: StorefrontCartLine): string =>
  variantLabel.trim() === '' ? title : `${title}, ${variantLabel.trim()}`;

const timers = new Map<string, ReturnType<typeof setTimeout>>();
function save(line: StorefrontCartLine, quantity: number): void {
  clearTimeout(timers.get(line.id));
  timers.set(
    line.id,
    setTimeout(async () => {
      timers.delete(line.id);
      if (quantity === line.quantity) return;
      const failure = await cart.setQuantity(line.id, quantity);
      if (failure !== null) feedback.report(failure, { id: 'cart-line' });
    }, SAVE_AFTER_MS)
  );
}

const root = ref<HTMLElement | null>(null);
function focusLine(id: string | undefined): boolean {
  const row = id === undefined ? null : root.value?.querySelector(`[data-line-id="${id}"]`);
  const target = row?.querySelector<HTMLElement>('a[href], button, input');
  target?.focus();
  return target != null;
}
async function remove(line: StorefrontCartLine, index: number): Promise<void> {
  emit('removing');
  const failure = await cart.remove(line.id);
  if (failure !== null) {
    feedback.report(failure, { id: 'cart-line' });
    return;
  }
  toast.show({
    id: 'cart-line-removed',
    title: t('cart.removed', { title: line.title }),
    action: { label: t('cart.undo'), onActivate: () => void undo() },
  });
  const left = cart.lines.value;
  await nextTick();
  if (!focusLine(left[index]?.id)) focusLine(left[index - 1]?.id);
}
async function undo(): Promise<void> {
  const failure = await cart.undoRemove();
  if (failure === null) return;
  toast.dismiss('cart-line-removed');
  feedback.report(failure, { id: 'cart-line' });
}

const LIST_PRICE = { yourPrice: 'sr-only', belowList: 'hidden' };
const listTotal = ({ listPrice, quantity }: StorefrontCartLine): number | undefined =>
  listPrice === undefined ? undefined : money.minor(listPrice * quantity);
</script>

<template>
  <ul ref="root" :aria-label="t('cart.items')" class="min-w-0" :class="compact ? 'small' : 'big'">
    <li v-for="(line, index) in props.lines" :key="line.id" :data-line-id="line.id" class="line">
      <span class="picture relative block overflow-hidden">
        <UiImageSlot
          :picture="line.image ? { url: line.image.src } : null"
          :index="index"
          :share="2"
          :sizes="compact ? '112px' : '176px'"
        />
      </span>
      <div class="flex min-w-0 flex-col items-start py-1">
        <component
          :is="compact ? 'h3' : 'h2'"
          class="font-body font-medium [overflow-wrap:anywhere]"
        >
          <Link
            :href="line.url"
            :as="EldraRouterLink"
            class="underline-hover inline-block min-h-6"
            >{{ line.title }}</Link
          >
        </component>
        <p v-if="line.variantLabel" class="text-muted">{{ line.variantLabel }}</p>
        <p v-if="line.soldInCurrency === false" class="font-medium">
          {{ t('currency.notSoldIn', { currency: money.currency.value ?? '' }) }}
        </p>
        <p v-if="compact && line.quantity > 1" class="text-muted">
          {{ t('cart.pieces', { count: line.quantity }) }}
        </p>
        <div
          v-if="!compact"
          class="mt-3.5 -ml-3"
          role="group"
          :aria-label="t('cart.quantityFor', { title: line.title })"
        >
          <QuantityStepper
            :model-value="line.quantity"
            :max="line.max ?? undefined"
            :disabled="line.soldInCurrency === false"
            :item-name="line.title"
            class="border-0"
            :classes="{
              decrease: 'size-11 border-0',
              increase: 'size-11 border-0',
              input: 'h-11 w-8 border-0 px-0 font-medium',
            }"
            @change="save(line, $event)"
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="underline-hover text-muted mt-auto h-auto min-h-11 border-0 px-0 font-normal hover:bg-transparent"
          @click="remove(line, index)"
          >{{ t('cart.remove') }}<span class="sr-only">: {{ nameOf(line) }}</span></Button
        >
      </div>
      <div
        class="price py-1 whitespace-nowrap"
        :aria-busy="cart.pending.value ? 'true' : undefined"
      >
        <VisuallyHidden>{{ t('cart.lineTotal') }}</VisuallyHidden>
        <Price
          v-if="line.soldInCurrency !== false"
          :amount="money.minor(line.lineTotal)"
          :list-price="listTotal(line)"
          class="inline"
          :classes="{ ...LIST_PRICE, current: 'text-body font-normal text-text' }"
        />
      </div>
    </li>
  </ul>
</template>

<style scoped>
ul {
  container: cart-lines / inline-size;
}
.line {
  display: grid;
  gap: 0 1.1rem;
  padding-bottom: var(--seam);
  grid-template-columns: 7rem minmax(0, 1fr) auto;
}
.picture {
  height: 9.5rem;
}
.big .line {
  grid-template-columns: 7.5rem minmax(0, 1fr);
  gap: 0 1rem;
}
.big .picture {
  grid-row: 1 / 3;
  height: auto;
  min-height: 10.5rem;
}
.big .price {
  grid-column: 2;
}
@media (width <= 800px) {
  .small .line {
    grid-template-columns: 5.5rem minmax(0, 1fr) auto;
    gap: 0 0.9rem;
  }
  .small .picture {
    height: 7.5rem;
  }
}
@media (width > 800px) {
  .big {
    margin-left: calc(var(--gut) * -1 + var(--edge));
  }
  .big .line {
    grid-template-columns: 11rem minmax(0, 1fr) auto;
    gap: 0 1.5rem;
  }
  .big .picture {
    grid-row: auto;
    height: 15rem;
  }
  .big .price {
    grid-column: auto;
  }
}
@media (width <= 340px) {
  .line .price {
    grid-column: 2;
  }
}
/* Text set twice as large: in rem, so it follows the size of the text and not only the window. */
@container cart-lines (width < 15rem) {
  .small .line,
  .big .line {
    grid-template-columns: 28% minmax(0, 1fr);
  }
  .line .price {
    grid-column: 2;
  }
  .line .picture {
    grid-row: 1 / 3;
    height: 9rem;
    min-height: 0;
  }
}
</style>
