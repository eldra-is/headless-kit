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
import { useSpecialDays } from '../../app/composables/useSpecialDays';
import { hasHours } from '../../app/utils/openingHours';
import ShopPanel from './parts/ShopPanel.vue';
import ShopStripItem from './parts/ShopStripItem.vue';
import SpecialDays from './parts/SpecialDays.vue';
import { shopsJsonLd, type Shop } from './parts/shop';
import { longWord } from '../../app/utils/longWord';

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
const special = useSpecialDays(() => data.value.specialDays);
const isPage = computed(() => data.value.variant === 'page');
const heading = computed(
  () =>
    data.value.heading ||
    (shops.value.length === 1 && !isPage.value && hasHours(shops.value[0]!.hours)
      ? t('shops.hours')
      : t('shops.heading'))
);
const JsonLd = () =>
  h('script', { type: 'application/ld+json', innerHTML: shopsJsonLd(shops.value, special.value) });
</script>

<template>
  <Section
    v-if="shops.length > 0 || isPage"
    as="section"
    :spacing="isPage ? 'none' : 'md'"
    :labelled-by="headingId"
    :class="isPage && 'pt-7 pb-[var(--eldra-section-md)]'"
  >
    <Container width="wide">
      <template v-if="isPage">
        <h1 :id="headingId" class="text-h1 word-room" :style="longWord(heading)">
          <span>{{ heading }}</span>
        </h1>
        <template v-if="shops.length === 0">
          <EditorPlaceholder
            v-if="editing"
            class="mt-9"
            :label="t('shops.hintLabel')"
            :help="t('shops.hintHelp')"
          />
          <p v-else class="mt-6 text-lg">{{ t('pageText.unwritten') }}</p>
        </template>
        <p v-if="editing" class="text-muted mt-4">{{ t('hours.specialHint') }}</p>
        <SpecialDays :days="special" class="bg-surface-strong mt-9 -mb-7 rounded-lg px-6 py-5" />
        <ul v-if="shops.length > 0" class="mid:grid-cols-2 wide:grid-cols-3 mt-9 grid gap-2">
          <ShopPanel
            v-for="(shop, index) in shops"
            :key="index"
            :shop="shop"
            :index="index"
            :entry-id="entryId"
            :special="special"
          />
        </ul>
        <JsonLd v-if="shops.length > 0" />
      </template>
      <div
        v-else
        class="shops-strip bg-surface-strong mid:px-12 mid:pt-11 mid:pb-[46px] grid grid-cols-1 gap-8 rounded-lg px-6 py-7"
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
          :style="[longWord(heading), { '--rows': Math.ceil(shops.length / 3) }]"
          class="text-h2 word-room"
        >
          <span>{{ heading }}</span>
        </h2>
        <ShopStripItem v-for="(shop, index) in shops" :key="index" :shop="shop" />
        <SpecialDays
          short
          :days="special"
          class="mid:col-span-full border-border-strong border-t pt-6"
        />
      </div>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('shops.hintLabel')"
    :help="t('shops.hintHelp')"
  />
</template>
