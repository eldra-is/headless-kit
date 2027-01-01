<script setup lang="ts">
/** The shops: in short on the front page, or a page of them with addresses, the whole week and a map. */
import { computed, h } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { safeHref } from '../../app/utils/links';
import ShopPanel from './parts/ShopPanel.vue';
import ShopStripItem from './parts/ShopStripItem.vue';
import { shopsJsonLd, type Shop } from './parts/shop';

const MAX_SHOPS = 12;

const props = defineProps<{ entry: EldraBlockEntry<'shops'> }>();
const { data, entryId } = useBlockData(props, 'shops');
const { t } = useI18n();
const editing = useEditing();
const headingId = `shops-${useUiId()}`;

const shops = computed<Shop[]>(() =>
  (data.value.items ?? []).slice(0, MAX_SHOPS).map((shop) => ({
    name: authorText(shop.name) || t('shops.ours'),
    address: authorText(shop.address),
    phone: authorText(shop.phone),
    mapLink: safeHref(shop.mapLink),
    picture: shop.picture ?? null,
    hours: shop.hours ?? {},
  }))
);
const isPage = computed(() => data.value.variant === 'page');
const heading = computed(
  () =>
    data.value.heading ||
    (shops.value.length === 1 && !isPage.value ? t('shops.hours') : t('shops.heading'))
);
const JsonLd = () =>
  h('script', { type: 'application/ld+json', innerHTML: shopsJsonLd(shops.value) });
</script>

<template>
  <Section
    v-if="shops.length > 0"
    as="section"
    :spacing="isPage ? 'none' : 'md'"
    :labelled-by="headingId"
    :class="isPage && 'pt-7 pb-[var(--eldra-section-md)]'"
  >
    <Container width="wide">
      <template v-if="isPage">
        <h1 :id="headingId" class="text-h1">{{ heading }}</h1>
        <ul class="mid:grid-cols-2 wide:grid-cols-3 mt-9 grid gap-2">
          <ShopPanel
            v-for="(shop, index) in shops"
            :key="index"
            :shop="shop"
            :index="index"
            :entry-id="entryId"
          />
        </ul>
        <JsonLd />
      </template>
      <div
        v-else
        class="bg-surface-strong mid:px-12 mid:pt-11 mid:pb-[46px] grid grid-cols-1 gap-8 rounded-lg px-6 py-7"
        :class="
          shops.length === 1
            ? 'mid:grid-cols-[1.1fr_3fr]'
            : 'mid:grid-cols-2 wide:grid-cols-[1.1fr_repeat(3,1fr)]'
        "
      >
        <h2
          :id="headingId"
          :class="
            shops.length > 1 && 'mid:col-span-full wide:col-span-1 wide:[grid-row:span_var(--rows)]'
          "
          :style="{ '--rows': Math.ceil(shops.length / 3) }"
          class="text-h2"
        >
          {{ heading }}
        </h2>
        <ShopStripItem v-for="(shop, index) in shops" :key="index" :shop="shop" />
      </div>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('shops.hintLabel')"
    :help="t('shops.hintHelp')"
  />
</template>
