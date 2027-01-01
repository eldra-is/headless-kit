<script setup lang="ts">
/**
 * The page that is not there, between the theme's own header and footer. One file serves every address
 * the site does not have, so the two lead to pages the theme starts a site with and not to the
 * merchant's menu. What a theme shows in them otherwise is in its `app/notFound.json`: `navigation` and
 * `footer` are the data of the two blocks, and `search: false` is for a theme without a search page. Where the
 * organisation sells nothing, both get `entry.shop: false`, and leave the cart and the account out.
 */
import { computed, onMounted } from 'vue';
import { Button, Container, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import FooterBlock from '../../blocks/footer/Block.vue';
import NavigationBlock from '../../blocks/navigation/Block.vue';
import { useNotFoundInLanguageOf } from '../composables/useNotFound';
import { SEARCH_PATH } from '../utils/links';
import EldraRouterLink from './EldraRouterLink.vue';

interface NotFoundParts {
  navigation?: Record<string, unknown>;
  footer?: Record<string, unknown>;
  search?: boolean;
}
const own = Object.values(
  import.meta.glob<NotFoundParts>('../notFound.json', { eager: true, import: 'default' })
)[0];

const { t } = useI18n();
const brandText = useSiteProfile().name;
const config = useRuntimeConfig();
/** What the organisation says of itself: a theme with a shop may stand on a site that sells nothing. */
const shop = (config.public.eldra as { sellsNothing?: true }).sellsNothing !== true;
const header = computed(
  () =>
    ({
      id: 'not-found-header',
      // A shop without a name still has a way home in its header.
      data: { brandText: brandText || t('notFound.back'), ...own?.navigation },
      ...(shop ? {} : { shop }),
    }) as unknown as EldraBlockEntry<'navigation'>
);
const footer = computed(
  () =>
    ({
      id: 'not-found-footer',
      data: { brandText, showNewsletter: false, ...own?.footer },
      ...(shop ? {} : { shop }),
    }) as unknown as EldraBlockEntry<'footer'>
);

const router = useRouter();
const inLanguageOf = useNotFoundInLanguageOf(config.app.baseURL);
// The document the host answered with, and not a dead link followed on the site.
const opened = useNuxtApp().isHydrating;
onMounted(() => {
  const asked = opened && performance.getEntriesByType('navigation')[0]?.name;
  const path = asked ? inLanguageOf(new URL(asked).pathname) : null;
  if (path !== null) void router.replace(path);
});
</script>

<template>
  <NavigationBlock :entry="header" />
  <main id="main" class="grid min-h-[70svh] content-center">
    <Section spacing="lg" labelled-by="not-found-title" data-eldra-not-found class="text-center">
      <Container width="narrow">
        <p class="text-muted text-sm font-semibold tracking-widest uppercase">
          {{ t('notFound.eyebrow') }}
        </p>
        <h1
          id="not-found-title"
          class="font-heading mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          {{ t('notFound.title') }}
        </h1>
        <p class="text-muted mt-4 text-lg">{{ t('notFound.body') }}</p>
        <div class="mt-8 flex flex-wrap justify-center gap-3">
          <Button variant="primary" href="/" :as="EldraRouterLink">{{ t('notFound.back') }}</Button>
          <Button
            v-if="own?.search !== false"
            variant="outline"
            :href="SEARCH_PATH"
            :as="EldraRouterLink"
            >{{ t('notFound.search') }}</Button
          >
        </div>
      </Container>
    </Section>
  </main>
  <FooterBlock :entry="footer" />
</template>
