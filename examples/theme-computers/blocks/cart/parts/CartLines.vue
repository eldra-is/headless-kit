<script setup lang="ts">
/** The products in the cart: on the page with how many of each, in the drawer only what they are. */
import { nextTick, ref } from 'vue';
import { Button, Link, Price, QuantityStepper, VisuallyHidden, useToast } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import UiImage from '../../../app/components/ui/UiImage.vue';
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
    <li
      v-for="(line, index) in props.lines"
      :key="line.id"
      :data-line-id="line.id"
      class="line border-border"
    >
      <span class="picture bg-surface relative block overflow-hidden">
        <UiImage
          v-if="line.image"
          :src="line.image.src"
          alt=""
          fill
          :sizes="compact ? '72px' : '128px'"
          :classes="{
            frame: 'bg-transparent',
            media: compact ? 'object-contain p-[9px]' : 'object-contain p-3 mid:p-4',
          }"
        />
      </span>
      <div class="words min-w-0">
        <component
          :is="compact ? 'h3' : 'h2'"
          class="font-heading leading-[1.2] font-bold [overflow-wrap:anywhere]"
          :class="compact ? 'mid:text-lg text-[1.0625rem]' : 'mid:text-[1.375rem] text-lg'"
        >
          <Link
            :href="line.url"
            :as="EldraRouterLink"
            class="underline-hover inline-block py-[3px]"
            >{{ line.title }}</Link
          >
        </component>
        <p v-if="line.variantLabel" class="text-muted text-[0.9375rem]">{{ line.variantLabel }}</p>
        <p v-if="line.soldInCurrency === false" class="text-[0.9375rem] font-semibold">
          {{ t('currency.notSoldIn', { currency: money.currency.value ?? '' }) }}
        </p>
        <p v-if="compact && line.quantity > 1" class="text-muted text-[0.9375rem]">
          {{ t('cart.pieces', { count: line.quantity }) }}
        </p>
        <Button
          v-if="!compact"
          type="button"
          variant="link"
          size="sm"
          class="text-text mt-1 h-auto min-h-8 p-0 text-[0.9375rem] font-normal"
          @click="remove(line, index)"
          >{{ t('cart.remove') }}<span class="sr-only">: {{ nameOf(line) }}</span></Button
        >
      </div>
      <div
        v-if="!compact"
        class="count"
        role="group"
        :aria-label="t('cart.quantityFor', { title: line.title })"
      >
        <QuantityStepper
          :model-value="line.quantity"
          :max="line.max ?? undefined"
          :disabled="line.soldInCurrency === false"
          :item-name="line.title"
          :classes="{
            decrease: 'h-[46px] w-[46px]',
            increase: 'h-[46px] w-[46px]',
            input: 'h-[46px] w-[34px] font-bold',
          }"
          @change="save(line, $event)"
        />
      </div>
      <div
        class="price text-right whitespace-nowrap"
        :aria-busy="cart.pending.value ? 'true' : undefined"
      >
        <VisuallyHidden>{{ t('cart.lineTotal') }}</VisuallyHidden>
        <Price
          v-if="line.soldInCurrency !== false"
          :amount="money.minor(line.lineTotal)"
          :list-price="listTotal(line)"
          class="inline"
          :classes="{
            ...LIST_PRICE,
            current: compact
              ? 'text-amount text-text text-lg mid:text-xl'
              : 'text-amount text-text text-xl mid:text-2xl',
          }"
        />
      </div>
    </li>
  </ul>
</template>

<style scoped>
.small .line {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  gap: 4px 16px;
  align-items: center;
  padding-block: 11px;
}
.small .picture {
  width: 72px;
  height: 72px;
  border-radius: var(--eldra-radius-md);
}
.big .line {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  gap: 8px 14px;
  align-items: center;
  padding-block: 18px;
  border-top-width: 1px;
}
.big .line:first-child {
  padding-top: 0;
  border-top: 0;
}
.big .picture {
  grid-row: 1 / 3;
  align-self: start;
  width: 96px;
  height: 96px;
  border-radius: var(--eldra-radius-lg);
}
.big .words {
  grid-column: 2 / 4;
}
.big .count {
  grid-column: 2;
  justify-self: start;
}
@media (width >= 40rem) {
  .big .line {
    grid-template-columns: 128px minmax(0, 1fr) auto minmax(120px, auto);
    gap: 8px 24px;
    padding-block: 20px;
  }
  .big .picture {
    grid-row: auto;
    width: 128px;
    height: 128px;
  }
  .big .words,
  .big .count {
    grid-column: auto;
  }
}
@media (width <= 21.25rem) {
  .big .line {
    grid-template-columns: 72px minmax(0, 1fr);
  }
  .big .picture {
    width: 72px;
    height: 72px;
  }
  .big :is(.words, .price) {
    grid-column: 2;
  }
  .big .price {
    text-align: left;
  }
}
</style>
