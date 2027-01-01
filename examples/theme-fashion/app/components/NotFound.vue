<script setup lang="ts">
/**
 * The page that is not there, with the way on: one file for every address and language a built site does
 * not have, so the header and footer lead to the theme's own pages and not to the merchant's menu.
 */
import { computed, onMounted } from 'vue';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { Button, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import FooterBlock from '../../blocks/footer/Block.vue';
import footerLinks from '../../blocks/footer/mock.json';
import NavigationBlock from '../../blocks/navigation/Block.vue';
import { SEARCH_PATH } from '../utils/links';
import EldraRouterLink from './EldraRouterLink.vue';

const { t } = useI18n();
const profile = useSiteProfile();
const to = (url: string) => ({ kind: 'url', url });

const header = computed(
  () =>
    ({
      id: 'not-found-header',
      data: {
        brandText: profile.name,
        menuItems: ['/products', '/verslun'].map((url) => ({ link: to(url) })),
        menuLinks: ['/wishlist', '/account', '/help'].map(to),
        searchLinks: [],
      },
    }) as unknown as EldraBlockEntry<'navigation'>
);
const footer = computed(
  () =>
    ({
      id: 'not-found-footer',
      data: { ...footerLinks, brandText: profile.name, showNewsletter: false },
    }) as unknown as EldraBlockEntry<'footer'>
);

/**
 * A host answers every address it does not have with the one `404.html`, which Nuxt opens as `/404`, in the
 * shop's first language. The language of the address that was asked for is read from the browser.
 */
const locale = useEldraLocale();
const router = useRouter();
const first = (path: string) => path.split('/')[1];
onMounted(() => {
  const asked = performance.getEntriesByType('navigation')[0]?.name;
  if (!asked) return;
  const segment = first(new URL(asked).pathname);
  const language = locale.supported.find((tag) => first(locale.switchPath(tag)) === segment);
  if (language && language !== locale.active) void router.replace(locale.switchPath(language));
});
</script>

<template>
  <div :key="locale.active ?? ''" class="flex min-h-full grow flex-col">
    <NavigationBlock :entry="header" />
    <main id="main" class="grow">
      <Section
        spacing="none"
        labelled-by="not-found-title"
        data-eldra-not-found
        data-opens-page="colour"
      >
        <div>
          <p>{{ t('notFound.eyebrow') }}</p>
          <h1 id="not-found-title">{{ t('notFound.title') }}</h1>
          <p>{{ t('notFound.body') }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button variant="primary" class="panel-button" href="/" :as="EldraRouterLink">{{
            t('notFound.back')
          }}</Button>
          <Button
            variant="primary"
            class="panel-button"
            :href="SEARCH_PATH"
            :as="EldraRouterLink"
            >{{ t('nav.search') }}</Button
          >
        </div>
      </Section>
    </main>
    <FooterBlock :entry="footer" />
  </div>
</template>
