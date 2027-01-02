<script setup lang="ts">
/** The shop's name in its own colour, or the merchant's logo in its place. */
import { computed } from 'vue';
import { Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { authorText } from '../utils/authorText';
import EldraRouterLink from './EldraRouterLink.vue';

const props = defineProps<{ name?: string; logoUrl?: string }>();
const { t } = useI18n();
const shopName = computed(() => authorText(props.name));
</script>

<template>
  <Link
    href="/"
    :as="EldraRouterLink"
    :underline="false"
    :aria-label="shopName ? t('nav.home', { name: shopName }) : t('breadcrumbs.home')"
    class="site-logo font-heading text-primary mid:text-[2rem] inline-flex min-h-11 items-center text-[1.6875rem] leading-none font-extrabold tracking-[-0.03em] hover:no-underline active:no-underline"
  >
    <img v-if="logoUrl" :src="logoUrl" alt="" class="h-11 w-auto max-w-56 object-contain" />
    <template v-else>{{ shopName ? name : t('breadcrumbs.home') }}</template>
  </Link>
</template>
