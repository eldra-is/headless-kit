<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { Button, Link, Price, QuantityStepper, VisuallyHidden, useToast } from '@eldrajs/ui';
import type { StorefrontCartLine } from '../../../app/storefront/types';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useStorefrontFeedback } from '../../../app/composables/useStorefrontFeedback';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import UiImage from '../../../app/components/ui/UiImage.vue';
import { isInternalHref, safeHref } from '../../../app/utils/links';
import { useMoney } from '../../../app/storefront/money';

const props = defineProps<{ lines: StorefrontCartLine[]; drawer?: boolean }>();

const emit = defineEmits<{
  removing: [];
}>();

const { t } = useI18n();
const money = useMoney();
const cart = useStorefront().cart;
const toast = useToast();
const feedback = useStorefrontFeedback();

const rootEl = ref<HTMLElement | null>(null);

const busy = computed(() => (cart.pending.value ? 'true' : undefined));

const LIST_PRICE_CLASSES = { yourPrice: 'sr-only', belowList: 'hidden' };

function listTotal(line: StorefrontCartLine): number | undefined {
  return line.listPrice === undefined ? undefined : money.minor(line.listPrice * line.quantity);
}

function hrefFor(line: StorefrontCartLine): string | null {
  return safeHref(line.url);
}

function linkAs(line: StorefrontCartLine): typeof EldraRouterLink | undefined {
  const href = hrefFor(line);
  return href !== null && isInternalHref(href) ? EldraRouterLink : undefined;
}

function removeLabel(line: StorefrontCartLine): string {
  const variant = line.variantLabel.trim();
  return variant === ''
    ? t('cart.removeItem', { title: line.title })
    : t('cart.removeItemVariant', { title: line.title, variant });
}

async function onQuantity(line: StorefrontCartLine, quantity: number): Promise<void> {
  if (quantity === line.quantity) return;
  const failure = await cart.setQuantity(line.id, quantity);
  if (failure !== null) feedback.report(failure, { id: 'cart-line' });
}

function focusLine(lineId: string | undefined): boolean {
  if (lineId === undefined) return false;
  const row = rootEl.value?.querySelector(`[data-line-id="${lineId}"]`);
  const target = row?.querySelector<HTMLElement>('a[href], button, input');
  if (!target) return false;
  target.focus();
  return true;
}

async function onRemove(line: StorefrontCartLine, index: number): Promise<void> {
  emit('removing');
  const failure = await cart.remove(line.id);
  if (failure !== null) {
    feedback.report(failure, { id: 'cart-line' });
    return;
  }
  toast.show({
    id: 'cart-line-removed',
    title: t('cart.removed', { title: line.title }),
    action: { label: t('cart.undo'), onActivate: () => void undoRemove() },
  });
  const remaining = cart.lines.value;
  await nextTick();
  if (!focusLine(remaining[index]?.id)) focusLine(remaining[index - 1]?.id);
}

async function undoRemove(): Promise<void> {
  const failure = await cart.undoRemove();
  if (failure === null) return;
  toast.dismiss('cart-line-removed');
  feedback.report(failure, { id: 'cart-line' });
}

const ROW_CLASS =
  'border-border grid grid-cols-[auto_minmax(0,1fr)] items-center ' +
  'gap-x-4 border-t py-5 first:border-t-0 first:pt-0';
const STEPPER_CLASSES = {
  decrease: 'h-[42px] w-9',
  increase: 'h-[42px] w-9',
  input: 'h-[42px] w-8 font-bold',
};
</script>

<template>
  <ul ref="rootEl" :aria-label="t('cart.items')" class="min-w-0">
    <TransitionGroup
      leave-active-class="motion-safe:transition-opacity motion-safe:duration-base motion-safe:ease-out"
      leave-to-class="motion-safe:opacity-0"
    >
      <li
        v-for="(line, index) in props.lines"
        :key="line.id"
        :data-line-id="line.id"
        :class="[ROW_CLASS, drawer ? '' : 'mid:gap-x-6']"
      >
        <div
          :class="[
            'bg-surface relative size-22 overflow-hidden rounded-md',
            'tiny:size-16',
            drawer ? '' : 'mid:size-32',
          ]"
        >
          <UiImage
            v-if="line.image"
            :src="line.image.src"
            alt=""
            fill
            sizes="128px"
            :classes="{
              frame: 'bg-surface',
              media: drawer ? 'object-contain p-2' : 'object-contain p-2 mid:p-3',
            }"
          />
        </div>
        <div
          :class="[
            'grid min-w-0 gap-x-4',
            drawer
              ? 'tiny:grid-cols-1 grid-cols-[minmax(0,1fr)_auto]'
              : 'mid:grid-cols-[minmax(0,1fr)_auto] mid:items-center',
          ]"
        >
          <div class="min-w-0">
            <Link
              v-if="hrefFor(line)"
              :href="hrefFor(line) ?? undefined"
              :as="linkAs(line)"
              :underline="false"
              class="text-lg leading-tight font-bold hover:underline"
            >
              {{ line.title }}
            </Link>
            <p v-else class="text-lg leading-tight font-bold">{{ line.title }}</p>
            <p v-if="line.variantLabel" class="text-muted mt-0.5">{{ line.variantLabel }}</p>
            <p
              v-if="line.soldInCurrency === false"
              class="text-body-sm text-warning"
              data-eldra-line-not-sold
            >
              {{ t('currency.notSoldIn', { currency: money.currency.value ?? '' }) }}
            </p>
          </div>
          <div
            :class="[
              'whitespace-nowrap tabular-nums',
              drawer
                ? 'tiny:order-3 tiny:mt-2'
                : 'mid:order-none mid:row-span-2 mid:mt-0 mid:text-right order-3 mt-1',
            ]"
            :aria-busy="busy"
          >
            <VisuallyHidden>{{ t('cart.lineTotal') }}</VisuallyHidden>
            <Price
              v-if="line.soldInCurrency !== false"
              :amount="money.minor(line.lineTotal)"
              :list-price="listTotal(line)"
              class="inline"
              :classes="{
                ...LIST_PRICE_CLASSES,
                current: drawer ? 'text-price text-xl' : 'text-price text-xl mid:text-2xl',
              }"
            />
          </div>
          <div
            :class="[
              'mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1',
              drawer && 'col-span-full',
            ]"
          >
            <div
              role="group"
              :aria-label="t('cart.quantityFor', { title: line.title })"
              :aria-busy="busy"
            >
              <QuantityStepper
                size="sm"
                :model-value="line.quantity"
                :max="line.max ?? undefined"
                :disabled="line.soldInCurrency === false"
                :item-name="line.title"
                :classes="STEPPER_CLASSES"
                @change="(value: number) => void onQuantity(line, value)"
              />
            </div>
            <Button
              type="button"
              variant="link"
              size="sm"
              class="min-h-11 text-[0.9375rem]"
              :aria-label="removeLabel(line)"
              @click="onRemove(line, index)"
              >{{ t('cart.remove') }}</Button
            >
          </div>
        </div>
      </li>
    </TransitionGroup>
  </ul>
</template>
