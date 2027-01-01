<script setup lang="ts">
/**
 * Account orders (`/account-orders`): the active customer's orders, newest first, ten to a page.
 * A consumer sees web orders and till sales; a business login sees the same pages with a second
 * tab for its company's orders on account (`kind=SALES_ORDER`). Each row links to
 * `/account-order?id=…`, the order's own page.
 */
import { computed, ref, watch, type Component } from 'vue';
import {
  Badge,
  Button,
  Container,
  EditorPlaceholder,
  EmptyState,
  Link,
  Pagination,
  Section,
  Tab,
  TabPanel,
  Tabs,
} from '@eldrajs/ui';
import { useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useAccount } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { iconComponent } from '../../app/composables/iconComponent';
import { useFormatDate } from '../../app/composables/useRegionalFormat';
import { useUiId } from '../../app/composables/useUiId';
import AccountGate from '../../app/components/AccountGate.vue';
import AccountNav from '../../app/components/AccountNav.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import {
  accountOrderHref,
  isBusinessLogin,
  type AccountOrderKind,
  type AccountOrderPage,
} from '../../app/storefront/account';
import { useMoney } from '../../app/storefront/money';
import { isInternalHref, safeHref } from '../../app/utils/links';
import { useOrderChannelLabel, useOrderStatusLabel } from '../../app/composables/useOrderLabels';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'account-orders'> }>();
const { data } = useBlockData(props, 'account-orders');
const { t } = useI18n();
const editing = useEditing();
const money = useMoney();
const formatDate = useFormatDate();
const statusLabel = useOrderStatusLabel();
const channelLabel = useOrderChannelLabel();
const resolveLink = useEldraLink();
const { account, phase, session, returnTo, retry } = useAccount();
const headingId = `account-orders-heading-${useUiId()}`;
const ReceiptIcon: Component = iconComponent('receipt');

const heading = computed(() => authorText(data.value.heading));
const signInHref = computed(() => account.signInHref(returnTo.value));
const shopHref = computed(() => safeHref(resolveLink(data.value.shopLink)?.href) ?? '/');
const shopAs = computed(() => (isInternalHref(shopHref.value) ? EldraRouterLink : undefined));
const business = computed(() => isBusinessLogin(session.value));

const kind = ref<AccountOrderKind>('ORDER');
const page = ref(1);
const result = ref<AccountOrderPage | null>(null);
const loading = ref(false);
const failed = ref(false);
let generation = 0;

async function load(): Promise<void> {
  const mine = ++generation;
  loading.value = true;
  failed.value = false;
  const answer = await account.orders(kind.value, page.value);
  if (mine !== generation) return;
  loading.value = false;
  if (answer.ok) result.value = answer.data;
  else if (answer.reason !== 'signed-out') failed.value = true;
}

watch(
  [phase, kind, page],
  () => {
    if (phase.value === 'signed-in') void load();
  },
  { immediate: true }
);
watch(kind, () => {
  page.value = 1;
  result.value = null;
});

const orders = computed(() => result.value?.items ?? []);
const totalPages = computed(() => result.value?.totalPages ?? 0);
const emptyTitle = computed(() =>
  kind.value === 'SALES_ORDER'
    ? t('account.orders.emptySalesTitle')
    : t('account.orders.emptyTitle')
);
const emptyText = computed(() =>
  kind.value === 'SALES_ORDER' ? t('account.orders.emptySalesText') : t('account.orders.emptyText')
);
</script>

<template>
  <Section spacing="md" :labelled-by="headingId">
    <Container width="content">
      <h1
        :id="headingId"
        class="font-heading text-text @tablet:text-h2 mb-6 text-[1.625rem] leading-[1.15] font-bold"
      >
        {{ heading || t('account.orders.title') }}
      </h1>

      <EditorPlaceholder
        v-if="editing"
        class="mb-6"
        :label="t('account.editorHintLabel')"
        :help="t('account.editorHintHelp')"
      />

      <AccountGate :phase="phase" :sign-in-href="signInHref" @retry="retry">
        <AccountNav current="orders" />

        <Tabs
          v-if="business"
          v-model="kind"
          variant="underline"
          :aria-label="t('account.orders.tabsLabel')"
          activation="auto"
          class="mb-6"
        >
          <template #tabs>
            <Tab value="ORDER" :title="t('account.orders.ordersTab')" />
            <Tab value="SALES_ORDER" :title="t('account.orders.salesOrdersTab')" />
          </template>
          <TabPanel value="ORDER" />
          <TabPanel value="SALES_ORDER" />
        </Tabs>

        <p v-if="result === null && loading" role="status" class="text-muted">
          {{ t('account.loading') }}
        </p>
        <EmptyState
          v-else-if="result === null && failed"
          variant="error"
          :heading-level="2"
          :title="t('account.orders.loadFailed')"
        >
          <template #actions>
            <Button type="button" variant="primary" :label="t('account.retry')" @click="load" />
          </template>
        </EmptyState>
        <EmptyState
          v-else-if="result !== null && orders.length === 0"
          :icon="ReceiptIcon"
          :heading-level="2"
          :title="emptyTitle"
          :text="emptyText"
        >
          <template #actions>
            <Button
              variant="primary"
              :href="shopHref"
              :as="shopAs"
              :label="t('account.orders.shopNow')"
            />
          </template>
        </EmptyState>

        <template v-else-if="result !== null">
          <ul
            role="list"
            class="divide-border border-border m-0 list-none divide-y rounded-lg border p-0"
            :aria-busy="loading ? 'true' : undefined"
            :aria-labelledby="headingId"
            data-account-orders
          >
            <li
              v-for="order in orders"
              :key="order.id"
              class="@tablet:grid-cols-[1fr_auto_auto] grid items-center gap-x-6 gap-y-1 p-4"
            >
              <div class="grid gap-0.5">
                <Link
                  :href="accountOrderHref(order)"
                  :as="EldraRouterLink"
                  variant="standalone"
                  class="text-text font-semibold"
                >
                  {{ t('account.orders.number', { number: order.number }) }}
                </Link>
                <span class="text-body-sm text-muted flex flex-wrap gap-x-3">
                  <span>{{
                    t('account.orders.placed', { date: formatDate(order.placedAt) ?? '' })
                  }}</span>
                  <span v-if="channelLabel(order.channel)">{{ channelLabel(order.channel) }}</span>
                </span>
              </div>
              <div>
                <Badge v-if="order.status" tone="neutral" :label="statusLabel(order.status)" />
              </div>
              <div class="text-text @tablet:text-right font-semibold">
                <span class="sr-only">{{ t('account.orders.total') }}: </span>
                {{ money.format(order.total, order.currency || undefined) }}
              </div>
            </li>
          </ul>
          <Pagination
            v-if="totalPages > 1"
            v-model:page="page"
            class="mt-6"
            :total-pages="totalPages"
            :aria-label="t('account.orders.pagination')"
          />
        </template>
      </AccountGate>
    </Container>
  </Section>
</template>
