<script setup lang="ts">
/** The end of every page: links in columns, how to reach the shop, the terms and the other languages. */
import { computed } from 'vue';
import { Container, CurrencyPicker, Link, Section } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import SiteLogo from '../../app/components/SiteLogo.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { authorText } from '../../app/utils/authorText';
import { languageName } from '../../app/utils/languageName';
import { isOfShop } from '../../app/utils/shopLinks';
import { longWord } from '../../app/utils/longWord';

const MAX_COLUMNS = 3;
const MAX_LINKS = 6;

const props = defineProps<{ entry: EldraBlockEntry<'footer'> & { shop?: boolean } }>();
const { data } = useBlockData(props, 'footer');
const { t, locale } = useI18n();
const locales = useEldraLocale();
const { currency } = useStorefront();
const { themeLinks } = useThemeLinks();
/** `NotFound.vue` says `false` of the shop on a site that sells nothing. */
const linksOf = (links: Parameters<typeof themeLinks>[0]) =>
  themeLinks(links).filter(({ href }) => props.entry.shop !== false || !isOfShop(href));

const HEADINGS: MessageKey[] = ['footer.shop', 'footer.help', 'footer.contact'];
const columns = computed(() =>
  (data.value.columns ?? [])
    .slice(0, MAX_COLUMNS)
    .map((column, index) => ({
      heading: authorText(column.heading) || t(HEADINGS[index]!),
      links: linksOf(column.links).slice(0, MAX_LINKS),
    }))
    .filter(({ links }) => links.length > 0)
);
const legal = computed(() => themeLinks(data.value.legalLinks));
const otherLocales = computed(() => locales.supported.filter((tag) => tag !== locales.active));
const ground = computed(() =>
  data.value.background === 'primary' || data.value.background === 'surface'
    ? data.value.background
    : 'none'
);
const SMALL = 'inline-flex min-h-7 items-center text-sm underline underline-offset-[3px]';
</script>

<template>
  <Section
    as="footer"
    :background="ground"
    spacing="none"
    class="mid:-mt-4 mid:pt-14! pt-10! pb-8"
    :class="ground === 'none' && 'footer-plain border-border border-t'"
  >
    <Container width="wide">
      <div
        class="footer-columns mid:grid-cols-4 wide:grid-cols-[1.1fr_repeat(3,1fr)] tiny:grid-cols-1 mid:gap-8 grid grid-cols-2 gap-x-4 gap-y-8"
      >
        <SiteLogo
          :name="data.brandText"
          :logo-url="data.brandLogo?.url"
          class="self-start"
          :class="ground === 'primary' && 'text-inherit'"
        />
        <nav v-for="(column, index) in columns" :key="index" :aria-label="column.heading">
          <h2 class="mb-2.5 text-[1.1875rem] leading-[1.05] font-bold">{{ column.heading }}</h2>
          <ul :style="longWord(column.links.map(({ label }) => label).join(' '))">
            <li v-for="(link, nth) in column.links" :key="nth" class="word-room">
              <Link
                :href="link.href"
                :as="link.as"
                class="underline-hover inline-flex min-h-[34px] items-center"
                >{{ link.label }}</Link
              >
            </li>
          </ul>
        </nav>
      </div>
      <div
        class="mt-11 flex flex-wrap items-center gap-x-7 gap-y-2 text-sm"
        :class="ground !== 'primary' && 'text-muted'"
      >
        <p v-if="data.note" class="mid:mr-auto mid:w-auto w-full">{{ data.note }}</p>
        <Link
          v-for="(link, nth) in legal"
          :key="nth"
          :href="link.href"
          :as="link.as"
          :class="SMALL"
          >{{ link.label }}</Link
        >
        <CurrencyPicker
          v-if="currency.offered.value.length > 1"
          :locale="locale"
          :currencies="currency.offered.value"
          :model-value="currency.active.value"
          :busy="currency.busy.value"
          placement="above"
          class="text-text"
          @update:model-value="currency.choose($event)"
        />
        <Link
          v-for="tag in otherLocales"
          :key="tag"
          :href="locales.switchPath(tag)"
          :lang="tag"
          :hreflang="tag"
          :class="SMALL"
          >{{ languageName(locales.name(tag), tag) }}</Link
        >
      </div>
    </Container>
  </Section>
</template>
