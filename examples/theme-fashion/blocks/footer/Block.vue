<script setup lang="ts">
/** The end of every page, on wine red: the newsletter, links in three columns, and the shop's name from edge
 *  to edge. */
import { computed } from 'vue';
import { CurrencyPicker, Link, Section } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import ShopWord from '../../app/components/ShopWord.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { authorText } from '../../app/utils/authorText';
import { languageName } from '../../app/utils/languageName';
import NewsletterLine from './parts/NewsletterLine.vue';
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
const LINK = 'underline-hover inline-flex min-h-9 items-center [overflow-wrap:anywhere]';
</script>

<template>
  <Section
    as="footer"
    background="accent"
    spacing="none"
    class="site-footer panel mid:pt-16 overflow-hidden px-[var(--gut)] pt-12"
  >
    <div
      class="mid:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] tiny:grid-cols-1 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-8"
    >
      <NewsletterLine
        v-if="data.showNewsletter !== false"
        :form-key="data.formKey"
        :heading="data.newsletterHeading"
        class="max-mid:col-span-full"
      />
      <span v-else class="max-mid:hidden" />
      <nav v-for="(column, index) in columns" :key="index" :aria-label="column.heading">
        <h2 class="mb-2 text-base leading-[1.45] font-medium">{{ column.heading }}</h2>
        <ul :style="longWord(column.links.map(({ label }) => label).join(' '))">
          <li v-for="link in column.links" :key="link.href + link.label" class="word-room">
            <Link :href="link.href" :as="link.as" :external="link.external" :class="LINK">{{
              link.label
            }}</Link>
          </li>
        </ul>
      </nav>
    </div>
    <div class="mt-12 flex flex-wrap items-center gap-x-6 gap-y-1">
      <Link v-for="link in legal" :key="link.href" :href="link.href" :as="link.as" :class="LINK">{{
        link.label
      }}</Link>
      <Link
        v-for="tag in otherLocales"
        :key="tag"
        :href="locales.switchPath(tag)"
        :lang="tag"
        :hreflang="tag"
        :class="LINK"
        >{{ languageName(locales.name(tag), tag) }}</Link
      >
      <CurrencyPicker
        v-if="currency.offered.value.length > 1"
        :locale="locale"
        :currencies="currency.offered.value"
        :model-value="currency.active.value"
        :busy="currency.busy.value"
        placement="above"
        @update:model-value="currency.choose($event)"
      />
    </div>
    <div class="footer-name mid:mt-8 mt-5 pb-1">
      <img
        v-if="data.brandLogo?.url"
        :src="data.brandLogo.url"
        alt=""
        class="mid:my-8 mid:max-h-40 my-6 max-h-24 w-auto max-w-[min(100%,32rem)] object-contain object-left"
      />
      <ShopWord v-else :name="data.brandText" />
    </div>
  </Section>
</template>
