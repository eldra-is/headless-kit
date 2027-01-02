<script setup lang="ts">
/** The cart: a page of its own, and the drawer the theme opens from the header on every page. */
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import {
  Button,
  Container,
  CURRENCY_KEY,
  Drawer,
  EditorPlaceholder,
  Link,
  Price,
  Section,
} from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import NothingHere from '../../app/components/NothingHere.vue';
import { useBlockData } from '../../app/composables/useBlockData';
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
import NotAdded from './parts/NotAdded.vue';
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
      <Container width="wide">
        <EditorPlaceholder
          :label="t('cart.drawerHintLabel')"
          :help="ownsDrawer ? t('cart.drawerHintHelp') : t('cart.drawerHintHosted')"
        />
      </Container>
    </Section>
    <Drawer
      v-if="ownsDrawer"
      v-model="drawerOpen"
      side="right"
      :title="t('pages.cart')"
      width="min(30rem, 100vw)"
      :classes="{
        panel: 'overflow-clip mid:rounded-l-xl max-mid:rounded-none',
        header: 'border-b-0',
        body: 'pt-0',
        footer: 'grid justify-items-center gap-3 border-border border-t',
      }"
    >
      <div class="grid gap-3">
        <NotAdded />
        <LoadFailed />
        <AddedWhilePaying />
        <NotSoldNotice v-if="cart.notSold.value.length > 0" />
      </div>
      <div
        v-if="isEmpty && !cart.loadFailed.value"
        class="grid justify-items-start gap-[22px] py-2"
      >
        <p class="mid:text-xl text-lg">{{ authorText(data.emptyText) || t('cart.empty') }}</p>
        <Button
          variant="primary"
          :href="CATALOGUE_PATH"
          :as="EldraRouterLink"
          class="underline-hover px-7 font-bold"
          @click="drawerOpen = false"
          >{{ t('desk.browse') }}</Button
        >
      </div>
      <CartLines v-else compact :lines="lines" />
      <template v-if="!isEmpty" #footer>
        <div class="flex w-full flex-wrap items-baseline justify-between gap-x-4">
          <span>{{ t('cart.subtotal') }}</span>
          <Price
            :amount="money.minor(cart.totals.value?.subtotal ?? 0, cart.currency.value)"
            :classes="{ current: 'text-amount text-text text-[2rem]' }"
          />
        </div>
        <div class="w-full"><CheckoutButton /></div>
        <Link
          href="/cart"
          :as="EldraRouterLink"
          class="link-strong inline-flex min-h-11 items-center"
          >{{ t('cart.viewCart') }}</Link
        >
      </template>
    </Drawer>
  </template>

  <Section v-else as="section" spacing="none" :labelled-by="headingId">
    <Container width="wide" class="pt-3 pb-[var(--eldra-section-md)]">
      <h1 :id="headingId" class="text-h1 mid:pb-7 pb-5 break-words">{{ t('pages.cart') }}</h1>
      <LoadFailed />
      <div
        v-if="isEmpty && !cart.loadFailed.value"
        ref="emptyRoot"
        tabindex="-1"
        class="outline-none"
      >
        <NothingHere :text="authorText(data.emptyText) || t('cart.empty')">
          <Button
            variant="primary"
            :href="CATALOGUE_PATH"
            :as="EldraRouterLink"
            class="underline-hover px-7 font-bold"
            >{{ t('desk.browse') }}</Button
          >
        </NothingHere>
      </div>
      <div
        v-else-if="!isEmpty"
        class="wide:grid-cols-[minmax(0,1fr)_400px] wide:gap-14 grid items-start gap-10"
      >
        <div class="min-w-0">
          <div class="grid gap-3 not-empty:mb-5 empty:hidden">
            <AddedWhilePaying />
            <NotSoldNotice v-if="cart.notSold.value.length > 0" />
          </div>
          <CartLines :lines="lines" @removing="onRemoving" />
        </div>
        <Summary
          :heading-id="`${headingId}-total`"
          :show-code="data.showDiscountField !== false"
          :note="note"
        />
      </div>
    </Container>
  </Section>
</template>
