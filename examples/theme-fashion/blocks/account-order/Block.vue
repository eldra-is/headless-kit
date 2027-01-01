<script setup lang="ts">
/**
 * Account order (`/account-order?id=…`): one order, read after mount with the session. The id and
 * the kind (`kind=SALES_ORDER` for a business customer's order on account) come from the query,
 * which one prerendered file serves for every order, the way `search` reads `?q=`. Another
 * customer's order is a not-found, exactly like one that does not exist.
 *
 * Tax: when the totals add up with the tax on top the tax is its own row; otherwise the prices
 * already include it and it is said under the total.
 */
import { computed, ref, watch, type Component } from 'vue';
import {
  Badge,
  Button,
  Container,
  EditorPlaceholder,
  EmptyState,
  Image,
  Link,
  Section,
} from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAccount, useQueryValue } from '../../app/composables/useAccount';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { iconComponent } from '../../app/composables/iconComponent';
import {
  useDeliveryKindLabel,
  useOrderChannelLabel,
  useOrderStatusLabel,
} from '../../app/composables/useOrderLabels';
import { useFormatDate } from '../../app/composables/useRegionalFormat';
import { useUiId } from '../../app/composables/useUiId';
import AccountGate from '../../app/components/AccountGate.vue';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { ACCOUNT_PATHS, type AccountOrderDetail } from '../../app/storefront/account';
import { useMoney } from '../../app/storefront/money';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'account-order'> }>();
const { data } = useBlockData(props, 'account-order');
const { t } = useI18n();
const editing = useEditing();
const money = useMoney();
const formatDate = useFormatDate();
const statusLabel = useOrderStatusLabel();
const channelLabel = useOrderChannelLabel();
const deliveryKindLabel = useDeliveryKindLabel();
const { account, phase, returnTo, retry, mounted } = useAccount();
const headingId = `account-order-heading-${useUiId()}`;
const PackageIcon: Component = iconComponent('package');

const queryId = useQueryValue('id');
const queryKind = useQueryValue('kind');
/** Read after mount only, like every query this one prerendered file answers. */
const orderId = computed(() => (mounted.value ? (queryId.value ?? '').trim() : ''));
const kind = computed(() => (queryKind.value === 'SALES_ORDER' ? 'SALES_ORDER' : 'ORDER'));
const backLabel = computed(() => authorText(data.value.backLabel) || t('account.order.back'));
const signInHref = computed(() => account.signInHref(returnTo.value));

const order = ref<AccountOrderDetail | null>(null);
const state = ref<'idle' | 'loading' | 'not-found' | 'failed'>('idle');

async function load(): Promise<void> {
  if (orderId.value === '') return;
  state.value = 'loading';
  const result = await account.order(orderId.value, kind.value);
  if (result.ok) {
    order.value = result.data;
    state.value = 'idle';
  } else if (result.reason === 'not-found' || result.reason === 'forbidden') {
    state.value = 'not-found';
  } else if (result.reason !== 'signed-out') {
    state.value = 'failed';
  }
}

watch(
  [phase, orderId, kind],
  () => {
    order.value = null;
    if (phase.value === 'signed-in') void load();
  },
  { immediate: true }
);

const currency = computed(() => order.value?.currency || undefined);
const format = (amount: number): string => money.format(amount, currency.value);
const taxSeparate = computed(() => {
  const totals = order.value?.totals;
  if (!totals) return false;
  const withTax =
    totals.subtotal - totals.discount + (totals.shipping ?? 0) + totals.tax - totals.giftCard;
  return totals.tax > 0 && Math.abs(withTax - totals.total) < 0.01;
});
const deliveryLabel = computed(() => {
  const delivery = order.value?.delivery;
  if (!delivery) return '';
  return [deliveryKindLabel(delivery.kind), delivery.carrier, delivery.place]
    .filter(Boolean)
    .join(', ');
});
</script>

<template>
  <Section spacing="md" :labelled-by="headingId">
    <Container width="content">
      <Link
        :href="ACCOUNT_PATHS.orders"
        :as="EldraRouterLink"
        variant="standalone"
        class="text-body-sm mb-4 inline-flex"
        :classes="{ label: 'inline-flex items-center gap-1' }"
      >
        <EldraIcon name="arrow-left" size="sm" aria-hidden="true" />
        {{ backLabel }}
      </Link>

      <h1
        :id="headingId"
        class="font-heading text-text @tablet:text-h2 mb-6 text-[1.625rem] leading-[1.15] font-bold"
      >
        {{ order ? t('account.order.title', { number: order.number }) : t('account.orders.title') }}
      </h1>

      <EditorPlaceholder
        v-if="editing"
        class="mb-6"
        :label="t('account.editorHintLabel')"
        :help="t('account.editorHintHelp')"
      />

      <AccountGate :phase="phase" :sign-in-href="signInHref" @retry="retry">
        <EmptyState
          v-if="orderId === ''"
          :icon="PackageIcon"
          :heading-level="2"
          :title="t('account.order.missingTitle')"
          :text="t('account.order.missingText')"
        >
          <template #actions>
            <Button
              variant="primary"
              :href="ACCOUNT_PATHS.orders"
              :as="EldraRouterLink"
              :label="backLabel"
            />
          </template>
        </EmptyState>
        <EmptyState
          v-else-if="state === 'not-found'"
          variant="noResults"
          :heading-level="2"
          :title="t('account.order.notFoundTitle')"
          :text="t('account.order.notFoundText')"
        />
        <EmptyState
          v-else-if="state === 'failed'"
          variant="error"
          :heading-level="2"
          :title="t('account.order.loadFailed')"
        >
          <template #actions>
            <Button type="button" variant="primary" :label="t('account.retry')" @click="load" />
          </template>
        </EmptyState>
        <p v-else-if="order === null" role="status" class="text-muted">
          {{ t('account.loading') }}
        </p>

        <div v-else class="@desktop:grid-cols-[2fr_1fr] grid grid-cols-1 gap-8" data-account-order>
          <div class="grid min-w-0 grid-cols-1 content-start gap-6">
            <div class="text-muted flex flex-wrap items-center gap-x-4 gap-y-2">
              <span>{{
                t('account.order.placed', { date: formatDate(order.placedAt) ?? '' })
              }}</span>
              <span v-if="channelLabel(order.channel)">{{ channelLabel(order.channel) }}</span>
              <Badge v-if="order.status" tone="neutral" :label="statusLabel(order.status)" />
            </div>

            <section :aria-labelledby="`${headingId}-items`">
              <h2 :id="`${headingId}-items`" class="text-h4 text-text mb-3 font-semibold">
                {{ t('account.order.items') }}
              </h2>
              <ul
                role="list"
                class="divide-border border-border m-0 list-none divide-y rounded-lg border p-0"
              >
                <li
                  v-for="line in order.lines"
                  :key="line.id"
                  class="flex flex-wrap items-center gap-4 p-4"
                >
                  <div class="bg-surface size-16 shrink-0 overflow-hidden rounded-md">
                    <Image
                      v-if="line.image"
                      :media="{ src: line.image.src }"
                      decorative
                      ratio="1x1"
                      sizes="4rem"
                    />
                  </div>
                  <div class="grid min-w-24 flex-1 grid-cols-1 gap-0.5 break-words">
                    <span class="text-text font-medium">{{ line.title }}</span>
                    <span v-if="line.variantLabel" class="text-body-sm text-muted">
                      {{ line.variantLabel }}
                    </span>
                    <span class="text-body-sm text-muted">
                      {{ t('account.order.qty', { count: line.quantity }) }}
                    </span>
                  </div>
                  <span class="text-text ms-auto font-medium">{{ format(line.lineTotal) }}</span>
                </li>
              </ul>
            </section>
          </div>

          <div class="grid min-w-0 grid-cols-1 content-start gap-6">
            <section
              class="border-border bg-surface rounded-lg border p-5"
              :aria-labelledby="`${headingId}-summary`"
            >
              <h2 :id="`${headingId}-summary`" class="text-h4 text-text mb-3 font-semibold">
                {{ t('account.order.summary') }}
              </h2>
              <dl class="m-0 grid gap-2">
                <div class="flex justify-between gap-4">
                  <dt class="text-muted">{{ t('account.order.subtotal') }}</dt>
                  <dd class="m-0">{{ format(order.totals.subtotal) }}</dd>
                </div>
                <div v-if="order.totals.discount > 0" class="flex justify-between gap-4">
                  <dt class="text-muted">{{ t('account.order.discount') }}</dt>
                  <dd class="m-0">−{{ format(order.totals.discount) }}</dd>
                </div>
                <div v-if="order.totals.shipping !== null" class="flex justify-between gap-4">
                  <dt class="text-muted">{{ t('account.order.shipping') }}</dt>
                  <dd class="m-0">
                    {{
                      order.totals.shipping === 0
                        ? t('account.order.free')
                        : format(order.totals.shipping)
                    }}
                  </dd>
                </div>
                <div v-if="taxSeparate" class="flex justify-between gap-4">
                  <dt class="text-muted">{{ t('account.order.tax') }}</dt>
                  <dd class="m-0">{{ format(order.totals.tax) }}</dd>
                </div>
                <div v-if="order.totals.giftCard > 0" class="flex justify-between gap-4">
                  <dt class="text-muted">{{ t('account.order.giftCard') }}</dt>
                  <dd class="m-0">−{{ format(order.totals.giftCard) }}</dd>
                </div>
                <div class="border-border flex justify-between gap-4 border-t pt-2 font-semibold">
                  <dt>{{ t('account.order.total') }}</dt>
                  <dd class="m-0">{{ format(order.totals.total) }}</dd>
                </div>
              </dl>
              <p v-if="!taxSeparate && order.totals.tax > 0" class="text-body-sm text-muted mt-2">
                {{ t('account.order.taxIncluded', { amount: format(order.totals.tax) }) }}
              </p>
            </section>

            <section v-if="order.address.length > 0" :aria-labelledby="`${headingId}-address`">
              <h2 :id="`${headingId}-address`" class="text-h4 text-text mb-2 font-semibold">
                {{ t('account.order.address') }}
              </h2>
              <address class="text-text not-italic">
                <span v-for="line in order.address" :key="line" class="block">{{ line }}</span>
              </address>
            </section>

            <section v-if="deliveryLabel" :aria-labelledby="`${headingId}-delivery`">
              <h2 :id="`${headingId}-delivery`" class="text-h4 text-text mb-2 font-semibold">
                {{ t('account.order.delivery') }}
              </h2>
              <p class="text-text">{{ deliveryLabel }}</p>
            </section>

            <section v-if="order.reference" :aria-labelledby="`${headingId}-reference`">
              <h2 :id="`${headingId}-reference`" class="text-h4 text-text mb-2 font-semibold">
                {{ t('account.order.reference') }}
              </h2>
              <p class="text-text">{{ order.reference }}</p>
            </section>
          </div>
        </div>
      </AccountGate>
    </Container>
  </Section>
</template>
