<script setup lang="ts">
/** The list items of the plain links in the menu and the footer, the other languages last. */
import { Link } from '@eldrajs/ui';
import EldraRouterLink from '../EldraRouterLink.vue';
import type { SiteLink } from '../../composables/useLinks';
import { useOtherLanguages } from '../../composables/useOtherLanguages';
import { isInternalHref } from '../../utils/links';

defineProps<{ links: readonly SiteLink[]; showLocale: boolean; linkClass: string }>();
const languages = useOtherLanguages();
</script>

<template>
  <li v-for="(link, nth) in links" :key="nth">
    <Link
      :href="link.href"
      :as="isInternalHref(link.href) ? EldraRouterLink : undefined"
      :underline="false"
      class="inline-flex items-center"
      :class="linkClass"
      >{{ link.label }}</Link
    >
  </li>
  <template v-if="showLocale">
    <li v-for="{ tag, href, name } in languages" :key="tag">
      <Link
        :href="href"
        :lang="tag"
        :hreflang="tag"
        :underline="false"
        class="inline-flex items-center"
        :class="linkClass"
        >{{ name }}</Link
      >
    </li>
  </template>
</template>
