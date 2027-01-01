<script setup lang="ts">
/**
 * What is on every page whatever an author puts on it: the skip link, which the not-found page needs
 * too, and the one place `useToast` draws its messages.
 *
 * `:page-key` is `@eldrajs/theme-nuxt`'s `eldraRouteKey` (auto-imported). A host that answers `/rooms`
 * with a redirect to `/rooms/` makes Nuxt navigate between the two while the page hydrates, and Nuxt's
 * own key differs between them, so every block would be built twice.
 */
import { Link, Toaster } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from './components/EldraRouterLink.vue';

const { t } = useI18n();
</script>

<template>
  <Link
    href="#main"
    :as="EldraRouterLink"
    variant="standalone"
    class="bg-primary text-primary-contrast sr-only rounded-md px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
  >
    {{ t('nav.skipToContent') }}
  </Link>
  <NuxtPage :page-key="eldraRouteKey" />
  <Toaster />
</template>
