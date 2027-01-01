<script setup lang="ts">
import { computed } from 'vue';
import {
  EldraBlockZone,
  EldraLayout,
  getBlockSchemaApiId,
  useEldraLocale,
} from '@eldrajs/theme-vue';
import { Button, Container, Section } from '@eldrajs/ui';
import EldraRouterLink from '../components/EldraRouterLink.vue';
import { useI18n } from 'vue-i18n';
import {
  LEADING_STRUCTURE_API_IDS,
  partitionPageBlocks,
  TRAILING_STRUCTURE_API_ID,
} from '../utils/pageStructure';
import { provideCurrentPage } from '../composables/useCurrentPage';
import { useNewsPage } from '../composables/useNewsPage';
import { usePageSeo } from '../composables/usePageSeo';

const {
  page,
  template,
  entry,
  catalog,
  layout,
  blocks,
  reusableComponentProjection,
  pending,
  error,
} = useEldraPage();
const { t } = useI18n();

// `/404` is prerendered (see nitro.prerender.routes) so a styled not-found
// shell exists for static hosts. Without gateway credentials the page-lookup
// call in useEldraPage() throws before it can resolve "no match", landing in
// the *error* branch instead of the not-found one. Treat the `/404` route
// (trailing slashes normalized) as not-found unconditionally so the
// prerendered artifact — and any real visitor routed there by a host's 404
// handling — always sees the not-found shell rather than a raw error
// message. `page === null && template === null` is the ordinary not-found
// case for any other route (no gateway error, just no match).
//
// Branch order below is: pending -> not-found (either reason) -> error ->
// layout/block zone. The not-found and error conditions are complementary
// (`error && !isNotFoundRoute` vs. `isNotFoundRoute || (page === null &&
// template === null)`), so `/404` always wins over a real error, while a
// real content route's error state is left fully reachable and unweakened.
const route = useRoute();
const isNotFoundRoute = computed(() => route.path.replace(/\/+$/, '') === '/404');
const isNotFound = computed(
  () => isNotFoundRoute.value || (page.value === null && template.value === null)
);

const contentLocale = useEldraLocale();
provideCurrentPage({
  page,
  entry,
  path: () => route.path,
  home: () => contentLocale.path('/'),
  search: () => /\?[^#]*/.exec(route.fullPath)?.[0] ?? '',
});
usePageSeo({ page: useNewsPage(page, blocks), template, entry, catalog, isNotFound, blocks });

/**
 * The page's flat block list, cut into the three landmark regions — see
 * `app/utils/pageStructure.ts` for the rule and for why rendering everything inside `<main>`
 * (which is what this template used to do) costs every page its `banner`/`contentinfo` landmarks
 * and makes `app/app.vue`'s "Skip to content" link land *above* the navigation it skips.
 *
 * Three sibling `EldraBlockZone`s, not one: the zone is a stateless renderer (it maps entries to
 * their block component inside a `data-eldra-block` wrapper and holds no per-zone state or
 * registration — see `@eldrajs/theme-vue`'s README and `EldraBlockZone.ts`), and Studio's
 * preview/overlay addresses blocks by those `data-eldra-block` attributes document-wide rather
 * than through a zone container. So editing, selection and live block updates behave exactly as
 * they did with a single zone, whichever region a block ends up in.
 *
 * `EldraLayout` cuts an authored layout the same way itself (its `landmarks`): only it knows which
 * nodes of the tree start and end the page. So it draws the page's `<main>` too, and this template
 * draws one around everything else.
 */
const structure = computed(() =>
  layout.value === null
    ? partitionPageBlocks(blocks.value, getBlockSchemaApiId)
    : { header: [], main: [], footer: [] }
);
const landmarks = {
  main: 'main',
  header: LEADING_STRUCTURE_API_IDS,
  footer: [TRAILING_STRUCTURE_API_ID],
};
/** An authored layout is drawn: nothing is being read, has failed or is missing. */
const showsLayout = computed(() => !pending.value && !error.value && !isNotFound.value);
</script>

<template>
  <EldraLayout
    v-if="showsLayout && layout !== null"
    :layout="layout"
    :blocks="blocks"
    :reusable-component-projection="reusableComponentProjection"
    :template-entry="entry ?? undefined"
    :landmarks="landmarks"
  />
  <template v-else>
    <EldraBlockZone v-if="structure.header.length > 0" :blocks="structure.header" />
    <main id="main">
      <Section v-if="pending" spacing="lg">
        <Container width="content">
          <p aria-busy="true">{{ t('loading') }}</p>
        </Container>
      </Section>
      <Section v-else-if="error && !isNotFoundRoute" spacing="lg">
        <Container width="content">
          <p role="alert">{{ error }}</p>
        </Container>
      </Section>
      <Section
        v-else-if="isNotFound"
        spacing="lg"
        labelled-by="not-found-title"
        data-eldra-not-found
        class="text-center"
      >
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
          <!-- `/` is always same-site, so it always routes: `Button`'s `as` hands the href to
               `EldraRouterLink` as `to`, exactly as a `Link` does. -->
          <Button variant="primary" class="mt-8" href="/" :as="EldraRouterLink">{{
            t('notFound.back')
          }}</Button>
        </Container>
      </Section>
      <EldraBlockZone v-else :blocks="structure.main" />
    </main>
    <EldraBlockZone v-if="structure.footer.length > 0" :blocks="structure.footer" />
  </template>
</template>
