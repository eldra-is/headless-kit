<script setup lang="ts">
/** The shops: in short on the front page, or each with its whole week, its telephone and a map. */
import { computed } from 'vue';
import { Button, Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { safeHref } from '../../app/utils/links';
import { longWord } from '../../app/utils/longWord';

const MAX_SHOPS = 6;
const MAX_ROWS = 7;

const props = defineProps<{ entry: EldraBlockEntry<'shop-hours'> }>();
const { data } = useBlockData(props, 'shop-hours');
const { t } = useI18n();
const editing = useEditing();
const headingId = `shops-${useUiId()}`;
const heading = computed(() => authorText(data.value.heading) || t('hours.heading'));

/** What the rows of a week are called when the merchant leaves their names out. */
const DAYS: MessageKey[] = ['hours.weekdays', 'hours.saturdays', 'hours.sundays'];

const isFull = computed(() => data.value.variant === 'full');
const shops = computed(() =>
  (data.value.shops ?? []).slice(0, MAX_SHOPS).map((shop) => {
    const phone = authorText(shop.phone);
    return {
      name: authorText(shop.name) || t('hours.ours'),
      address: authorText(shop.address),
      // A day without a time is closed, unless no day has one: then nobody has filled them in yet.
      hours: (shop.hours?.some(({ time }) => authorText(time) !== '') ? shop.hours : [])
        .slice(0, MAX_ROWS)
        .flatMap((row, index) => {
          const days = authorText(row.days) || (DAYS[index] ? t(DAYS[index]) : '');
          const time = authorText(row.time).replace(/\s*[-–]\s*/g, ' - ');
          return days === ''
            ? []
            : [{ days, time: time || t('hours.closed'), isOpen: time !== '' }];
        }),
      phone,
      phoneHref: `tel:${phone.replace(/[^\d+]/g, '')}`,
      map: safeHref(shop.mapLink),
    };
  })
);
</script>

<template>
  <Section
    v-if="shops.length > 0"
    as="section"
    :spacing="isFull ? 'none' : 'md'"
    :labelled-by="isFull ? undefined : headingId"
    :aria-label="isFull ? t('pages.shops') : undefined"
    :class="isFull && 'shops-full pb-[var(--eldra-section-md)]'"
  >
    <Container width="wide">
      <ul v-if="isFull" class="mid:mt-4 mid:grid-cols-2 mid:gap-4 mt-2.5 grid gap-2.5">
        <li
          v-for="(shop, index) in shops"
          :key="index"
          class="bg-surface mid:px-11 mid:py-10 grid grid-cols-1 content-start gap-[18px] rounded-xl px-6 py-7"
        >
          <div>
            <h2 class="text-h2 word-room" :style="longWord(shop.name)">
              <span>{{ shop.name }}</span>
            </h2>
            <p v-if="shop.address">{{ shop.address }}</p>
          </div>
          <dl v-if="shop.hours.length > 0" class="grid gap-2.5 text-lg">
            <div
              v-for="(row, nth) in shop.hours"
              :key="nth"
              class="flex flex-wrap justify-between gap-x-4"
            >
              <dt>{{ row.days }}</dt>
              <dd class="font-semibold whitespace-nowrap">{{ row.time }}</dd>
            </div>
          </dl>
          <p v-if="shop.phone">
            <Link :href="shop.phoneHref" class="link-strong inline-flex min-h-9 items-center">{{
              shop.phone
            }}</Link>
          </p>
          <div v-if="shop.map">
            <Button variant="outline" :href="shop.map" class="underline-hover px-7 font-bold"
              >{{ t('hours.map') }}<span class="sr-only">, {{ shop.name }}</span></Button
            >
          </div>
        </li>
      </ul>
      <div
        v-else
        class="shops-short bg-surface mid:gap-8 mid:p-11 grid gap-6 rounded-xl px-6 py-7"
        :class="
          shops.length === 1
            ? 'mid:grid-cols-[1.1fr_2fr]'
            : 'mid:grid-cols-2 wide:grid-cols-[1.1fr_1fr_1fr]'
        "
      >
        <h2
          :id="headingId"
          class="text-h2 word-room"
          :class="
            shops.length > 1 && 'mid:col-span-full wide:col-span-1 wide:row-[span_var(--rows)]'
          "
          :style="[longWord(heading), { '--rows': Math.ceil(shops.length / 2) }]"
        >
          <span>{{ heading }}</span>
        </h2>
        <div v-for="(shop, index) in shops" :key="index">
          <h3 class="text-h3 word-room mb-1.5" :style="longWord(shop.name)">
            <span>{{ shop.name }}</span>
          </h3>
          <p v-if="shop.address">{{ shop.address }}</p>
          <template v-for="(row, nth) in shop.hours" :key="nth">
            <p v-if="row.isOpen">{{ row.days }} {{ row.time }}</p>
          </template>
          <Link
            v-if="shop.map"
            :href="shop.map"
            class="link-strong mt-2 inline-flex min-h-9 items-center"
            >{{ t('hours.map') }}<span class="sr-only">, {{ shop.name }}</span></Link
          >
        </div>
      </div>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('hours.hintLabel')"
    :help="t('hours.hintHelp')"
  />
</template>
