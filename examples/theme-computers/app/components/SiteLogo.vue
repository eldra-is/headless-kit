<script setup lang="ts">
/** The shop's name in its own colour, or the merchant's logo in its place. */
import { Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from './EldraRouterLink.vue';

defineProps<{ name: string; logoUrl?: string }>();
const { t } = useI18n();
</script>

<template>
  <Link
    href="/"
    :as="EldraRouterLink"
    :underline="false"
    :aria-label="t('nav.home', { name })"
    class="font-heading text-primary mid:text-[2rem] inline-flex min-h-11 items-center text-[1.6875rem] leading-none font-extrabold tracking-[-0.03em]"
  >
    <img v-if="logoUrl" :src="logoUrl" alt="" class="h-11 w-auto max-w-56 object-contain" />
    <template v-else>{{ name }}</template>
  </Link>
</template>
