<script setup lang="ts">
/** The cart: a page of its own, and the drawer the theme opens from the header on every page. */
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import { Button, CURRENCY_KEY, Drawer, EditorPlaceholder, Link, Price, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import NothingHere from '../../app/components/NothingHere.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useCartNews } from '../../app/composables/useCartNews';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { CATALOGUE_PATH } from '../../app/storefront/categories';
import { useMoney } from '../../app/storefront/money';
import { authorText } from '../../app/utils/authorText';
import AddedWhilePaying from './parts/AddedWhilePaying.vue';
import CartLines from './parts/CartLines.vue';
import CheckoutButton from './parts/CheckoutButton.vue';
import LoadFailed from './parts/LoadFailed.vue';
import NotSoldNotice from './parts/NotSoldNotice.vue';
import Summary from './parts/Summary.vue';

const props = defineProps<{
  entry: EldraBlockEntry<'cart'>;
  /** Set by `app/app.vue` alone, which opens the one drawer of the site. */
  host?: boolean;
}>();
const { data } = useBlockData(props, 'cart');
const editing = useEditing();
const { t } = useI18n();
const money = useMoney();
const { cart } = useStorefront();
// Every price under the cart is in the cart's own currency, which can differ from the shop's.
provide(CURRENCY_KEY, () => cart.currency.value ?? money.currency.value);

const uid = useUiId();
const headingId = `cart-${uid}`;
const isDrawer = computed(() => data.value.variant !== 'page');
const drawerOpen = cart.drawerOpen;
/** What was just put in is said once, at the top of the drawer. */
const news = useCartNews();
watch(drawerOpen, (open) => {
  if (!open) news.value = '';
});
const lines = cart.lines;
const isEmpty = computed(() => lines.value.length === 0);
const note = computed(() => authorText(data.value.note));

// The drawer of an author's own block gives way to the one of the site.
const ownsDrawer = computed(
  () => isDrawer.value && (props.host === true || !cart.drawerHosted.value)
);
onMounted(() => {
  if (ownsDrawer.value) cart.drawerAvailable.value = true;
});
watch(ownsDrawer, (owns) => (cart.drawerAvailable.value = owns));
onBeforeUnmount(() => {
  if (ownsDrawer.value) cart.drawerAvailable.value = false;
});

/** When the last line is taken off there is no next line to go to, so focus goes to what is left. */
const emptyRoot = ref<HTMLElement | null>(null);
let isRemoving = false;
function onRemoving(): void {
  isRemoving = true;
}
watch(isEmpty, async (empty) => {
  const wasRemoving = isRemoving;
  isRemoving = false;
  if (!empty || !wasRemoving) return;
  await nextTick();
  emptyRoot.value?.focus();
});
</script>

<template>
  <template v-if="isDrawer">
    <Section v-if="editing && !host" spacing="sm">
      <EditorPlaceholder
        :label="t('cart.drawerHintLabel')"
        :help="ownsDrawer ? t('cart.drawerHintHelp') : t('cart.drawerHintHosted')"
      />
    </Section>
    <Drawer
      v-if="ownsDrawer"
      v-model="drawerOpen"
      side="right"
      :title="t('pages.cart')"
      :classes="{ footer: 'grid justify-items-center gap-1 border-t-0' }"
    >
      <p role="status" class="not-empty:bg-surface not-empty:mb-4 not-empty:px-4 not-empty:py-3">
        {{ news }}
      </p>
      <div class="grid gap-3 not-empty:mb-4">
        <LoadFailed />
        <AddedWhilePaying />
        <NotSoldNotice v-if="cart.notSold.value.length > 0" />
      </div>
      <NothingHere
        v-if="isEmpty && !cart.loadFailed.value"
        :text="authorText(data.emptyText) || t('cart.empty')"
      >
        <Button
          variant="primary"
          :href="CATALOGUE_PATH"
          :as="EldraRouterLink"
          class="underline-hover px-7"
          @click="drawerOpen = false"
          >{{ t('cart.browse') }}</Button
        >
      </NothingHere>
      <CartLines v-else compact :lines="lines" />
      <template v-if="!isEmpty" #footer>
        <div class="flex w-full flex-wrap items-baseline justify-between gap-x-4 pb-3 text-xl">
          <span>{{ t('cart.subtotal') }}</span>
          <Price
            :amount="money.minor(cart.totals.value?.subtotal ?? 0, cart.currency.value)"
            :classes="{ current: 'text-xl font-medium text-text' }"
          />
        </div>
        <div class="w-full"><CheckoutButton /></div>
        <Link
          href="/cart"
          :as="EldraRouterLink"
          class="underline-hover inline-flex min-h-11 items-center"
          >{{ t('cart.viewCart') }}</Link
        >
      </template>
    </Drawer>
  </template>

  <Section v-else as="section" spacing="none" :labelled-by="headingId">
    <div
      class="page-columns grid"
      :class="!isEmpty && 'wide:min-h-176 wide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]'"
    >
      <div class="page-head wide:pb-12 min-w-0 pb-4">
        <h1 :id="headingId" class="text-poster mid:mb-12 mb-8">
          {{ isEmpty && !cart.loadFailed.value ? t('cart.empty') : t('pages.cart') }}
        </h1>
        <div class="grid gap-3 not-empty:mb-5 empty:hidden">
          <LoadFailed />
          <AddedWhilePaying />
          <NotSoldNotice v-if="cart.notSold.value.length > 0" />
        </div>
        <div
          v-if="isEmpty && !cart.loadFailed.value"
          ref="emptyRoot"
          tabindex="-1"
          class="outline-none"
        >
          <NothingHere :text="authorText(data.emptyText)">
            <Button
              variant="primary"
              :href="CATALOGUE_PATH"
              :as="EldraRouterLink"
              class="underline-hover px-7"
              >{{ t('cart.browse') }}</Button
            >
          </NothingHere>
        </div>
        <CartLines v-else-if="!isEmpty" :lines="lines" @removing="onRemoving" />
      </div>
      <Summary
        v-if="!isEmpty"
        :heading-id="`${headingId}-total`"
        :show-code="data.showDiscountField !== false"
        :note="note"
      />
    </div>
  </Section>
</template>
