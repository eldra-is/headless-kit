<script setup lang="ts">
/** The end of every page, on a dark ground: links in columns, the terms, languages and currencies. */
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

const HEADINGS: MessageKey[] = ['footer.help', 'footer.account', 'footer.shop'];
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
const SMALL = 'inline-flex min-h-9 items-center text-[0.9375rem] underline-offset-4';
</script>

<template>
  <Section
    as="footer"
    background="primary"
    spacing="none"
    class="site-footer pt-14 pb-7 [--eldra-color-focus-inner:var(--color-primary)] [--eldra-color-focus:var(--color-primary-contrast)]"
  >
    <Container width="wide">
      <div
        class="footer-columns mid:grid-cols-[1.6fr_repeat(3,1fr)] tiny:grid-cols-1 grid grid-cols-2 gap-8"
      >
        <div class="mid:col-span-1 tiny:col-span-1 col-span-2">
          <SiteLogo :name="data.brandText" :logo-url="data.brandLogo?.url" />
        </div>
        <nav v-for="(column, index) in columns" :key="index" :aria-label="column.heading">
          <h2 class="text-lg leading-[1.05] font-bold">{{ column.heading }}</h2>
          <ul class="mt-2" :style="longWord(column.links.map(({ label }) => label).join(' '))">
            <li v-for="(link, nth) in column.links" :key="nth" class="word-room">
              <Link
                :href="link.href"
                :as="link.as"
                :underline="false"
                class="soft-line inline-flex min-h-9 items-center"
                >{{ link.label }}</Link
              >
            </li>
          </ul>
        </nav>
      </div>
      <div
        class="mt-11 flex flex-wrap items-center gap-x-7 gap-y-1 border-t border-current/28 pt-5"
      >
        <Link
          v-for="(link, nth) in legal"
          :key="nth"
          :href="link.href"
          :as="link.as"
          :class="SMALL"
          >{{ link.label }}</Link
        >
        <div class="mid:ml-auto flex flex-wrap items-center gap-x-7 gap-y-1">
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
      </div>
    </Container>
  </Section>
</template>
