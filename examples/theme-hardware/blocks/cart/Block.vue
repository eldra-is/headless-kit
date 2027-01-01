<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import {
  Button,
  Container,
  Drawer,
  EditorPlaceholder,
  CURRENCY_KEY,
  Price,
  Section,
} from '@eldrajs/ui';
import { useBlockData } from '../../app/composables/useBlockData';
import { storeAmountIn, useStoreAmounts } from '../../app/composables/usePriceTokens';
import { useEditing } from '../../app/composables/useEditing';
import { useProductCount } from '../../app/composables/useProductCount';
import { useStorefront } from '../../app/composables/useStorefront';
import { useI18n } from 'vue-i18n';
import { useUiId } from '../../app/composables/useUiId';
import SilhouetteBand from '../../app/components/SilhouetteBand.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { CATALOGUE_PATH } from '../../app/storefront/categories';
import { DRAWER_LOOK } from '../../app/drawerLook';
import { isInternalHref, safeHref } from '../../app/utils/links';
import { useMoney } from '../../app/storefront/money';
import CartLines from './parts/CartLines.vue';
import ShippingBar from './parts/ShippingBar.vue';
import Summary from './parts/Summary.vue';
import NotSoldNotice from './parts/NotSoldNotice.vue';
import CheckoutButton from './parts/CheckoutButton.vue';
import LoadFailed from './parts/LoadFailed.vue';
import AddedWhilePaying from './parts/AddedWhilePaying.vue';

const props = defineProps<{
  entry: EldraBlockEntry<'cart'>;
  host?: boolean;
}>();
const { data } = useBlockData(props, 'cart');
const editing = useEditing();
const { t } = useI18n();
const money = useMoney();
const storefront = useStorefront();
const cart = storefront.cart;
provide(CURRENCY_KEY, () => cart.currency.value ?? money.currency.value);
const hasNotSold = computed(() => cart.notSold.value.length > 0);

const uid = useUiId();
const headingId = `cart-title-${uid}`;
const summaryHeadingId = `cart-summary-${uid}`;

const variant = computed(() => data.value.variant ?? 'drawer');
const isDrawer = computed(() => variant.value === 'drawer');

const drawerOpen = cart.drawerOpen;
const lines = cart.lines;
const count = cart.count;

const isEmpty = computed(() => lines.value.length === 0);
const subtotal = computed(() => cart.totals.value?.subtotal ?? 0);
const countOf = useProductCount();
const countLabel = computed(() => countOf(count.value));

const defersToHost = computed(() => props.host !== true && cart.drawerHosted.value);
const ownsDrawer = computed(() => isDrawer.value && !defersToHost.value);

onMounted(() => {
  if (ownsDrawer.value) cart.drawerAvailable.value = true;
});
watch(ownsDrawer, (owns) => {
  cart.drawerAvailable.value = owns;
});
onBeforeUnmount(() => {
  if (ownsDrawer.value) cart.drawerAvailable.value = false;
});

const note = computed(() => (data.value.note ?? '').trim());
const emptyTitle = computed(() => (data.value.emptyTitle ?? '').trim());
const emptyText = computed(() => (data.value.emptyText ?? '').trim());
const emptyLinkLabel = computed(
  () => (data.value.emptyLinkLabel ?? '').trim() || t('cart.continueShopping')
);
const emptyLinkHref = computed(() => safeHref(data.value.emptyLinkHref || CATALOGUE_PATH));
const hasEmptyLink = computed(() => emptyLinkHref.value !== null);
const emptyLinkAs = computed(() =>
  emptyLinkHref.value !== null && isInternalHref(emptyLinkHref.value) ? EldraRouterLink : undefined
);

const showDiscountField = computed(() => data.value.showDiscountField ?? true);
const storeAmounts = useStoreAmounts();
const threshold = computed(() =>
  data.value.showShippingBar === true
    ? storeAmountIn(
        storeAmounts,
        'freeShippingThreshold',
        cart.currency.value ?? money.currency.value
      )
    : null
);

const CART_PATH = '/cart';

const emptyRoot = ref<HTMLElement | null>(null);

let removalPending = false;

function onRemoving(): void {
  removalPending = true;
}

watch(isEmpty, async (empty) => {
  const pending = removalPending;
  removalPending = false;
  if (!empty || !pending) return;
  await nextTick();
  const heading = emptyRoot.value?.querySelector<HTMLElement>('h2');
  if (!heading) return;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus();
});

function closeDrawer(): void {
  drawerOpen.value = false;
}

const DRAWER_CLASSES = {
  ...DRAWER_LOOK,
  panel: 'border-0 mid:rounded-l-lg',
  body: '@container pt-1',
  footer: 'grid gap-0 border-t px-6 pt-5 pb-4',
};
</script>

<template>
  <template v-if="isDrawer">
    <Section v-if="editing && !host" spacing="sm">
      <Container width="content">
        <EditorPlaceholder
          :label="t('cart.drawerHintLabel')"
          :help="defersToHost ? t('cart.drawerHintHosted') : t('cart.drawerHintHelp')"
        />
      </Container>
    </Section>

    <Drawer
      v-if="ownsDrawer"
      v-model="drawerOpen"
      side="right"
      :title="count > 0 ? t('cart.titleCount', { count }) : t('cart.title')"
      :classes="DRAWER_CLASSES"
    >
      <template v-if="isEmpty">
        <div ref="emptyRoot">
          <LoadFailed />
          <SilhouetteBand
            v-if="!cart.loadFailed.value"
            :title="emptyTitle || t('cart.emptyFallbackTitle')"
            :text="emptyText || undefined"
          >
            <Button
              v-if="hasEmptyLink"
              variant="primary"
              size="lg"
              :href="emptyLinkHref ?? undefined"
              :as="emptyLinkAs"
              :label="emptyLinkLabel"
              @click="closeDrawer"
            />
          </SilhouetteBand>
        </div>
      </template>
      <template v-else>
        <ShippingBar panel="edge" :threshold="threshold" :subtotal="subtotal" />
        <LoadFailed class="mb-4" />
        <AddedWhilePaying class="mb-4" />
        <NotSoldNotice v-if="hasNotSold" class="mb-4" />
        <CartLines drawer :lines="lines" @removing="onRemoving" />
      </template>

      <template v-if="!isEmpty" #footer>
        <div class="mb-4 flex items-baseline justify-between gap-4">
          <span class="font-bold">{{ t('cart.subtotal') }}</span>
          <Price
            :amount="money.minor(subtotal, cart.currency.value)"
            class="tabular-nums"
            :classes="{ current: 'text-price text-[1.75rem] leading-none' }"
          />
        </div>
        <p
          v-if="cart.notSold.value.length > 0"
          class="text-muted text-body-sm"
          data-eldra-not-included
        >
          {{
            cart.notSold.value.length === 1
              ? t('currency.notIncludedOne')
              : t('currency.notIncludedMany', { count: cart.notSold.value.length })
          }}
        </p>
        <p v-if="note" class="text-muted text-body-sm text-center">{{ note }}</p>
        <CheckoutButton />
        <Button
          variant="link"
          class="mt-2.5 min-h-11 justify-self-center"
          :href="CART_PATH"
          :as="EldraRouterLink"
          :label="t('cart.viewCart')"
        />
      </template>
    </Drawer>
  </template>

  <Section v-else spacing="none" :labelled-by="headingId" class="pt-7 pb-[var(--eldra-section-md)]">
    <Container width="wide">
      <h1 :id="headingId" class="text-h1 mb-8">{{ t('cart.title') }}</h1>
      <div v-if="isEmpty" ref="emptyRoot">
        <LoadFailed />
        <SilhouetteBand
          v-if="!cart.loadFailed.value"
          :title="emptyTitle || t('cart.emptyFallbackTitle')"
          :text="emptyText || undefined"
        >
          <Button
            v-if="hasEmptyLink"
            variant="primary"
            size="lg"
            :href="emptyLinkHref ?? undefined"
            :as="emptyLinkAs"
            :label="emptyLinkLabel"
          />
        </SilhouetteBand>
      </div>

      <div
        v-else
        class="wide:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] wide:items-start wide:gap-14 grid grid-cols-1 gap-10"
      >
        <div class="grid min-w-0 gap-2">
          <ShippingBar panel="card" :threshold="threshold" :subtotal="subtotal" />
          <LoadFailed />
          <AddedWhilePaying />
          <NotSoldNotice v-if="hasNotSold" />
          <CartLines :lines="lines" @removing="onRemoving" />
        </div>

        <Summary
          :heading-id="summaryHeadingId"
          :show-discount="showDiscountField"
          :count-label="countLabel"
          :note="note"
        />
      </div>
    </Container>
  </Section>
</template>
