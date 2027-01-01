<script setup lang="ts">
/** The section over an article's headline, a link to the page that lists it. */
import { computed } from 'vue';
import { Link } from '@eldrajs/ui';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import { useListPages, useSectionName } from '../../../app/composables/useNews';
import type { Section } from '../../../app/news/sections';

const props = defineProps<{ section: Section | null; dark?: boolean }>();
const sectionName = useSectionName();
const pages = useListPages();
const href = computed(() => pages.ofSection(props.section) ?? undefined);
</script>

<template>
  <p
    v-if="section"
    class="section-link flex min-h-7 items-center font-semibold"
    :class="dark ? 'text-primary-contrast' : 'text-accent'"
  >
    <Link
      :href="href"
      :as="EldraRouterLink"
      :underline="false"
      class="inline-flex min-h-7 items-center text-inherit"
      :class="dark && '[--eldra-color-focus:var(--eldra-color-focus-inner)]'"
      >{{ sectionName(section) }}</Link
    >
  </p>
</template>
