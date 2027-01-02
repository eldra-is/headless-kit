<script setup lang="ts">
/** The shop's name in the narrow letters of the theme, or the merchant's logo in its place. On a picture a
 *  logo needs its own light version; without one the name stands there. */
import { computed } from 'vue';
import { Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { authorText } from '../utils/authorText';
import EldraRouterLink from './EldraRouterLink.vue';

const props = defineProps<{ name?: string; logoUrl?: string; lightLogoUrl?: string }>();
const { t } = useI18n();
const shopName = computed(() => authorText(props.name));
const LOGO = 'max-h-11 w-auto max-w-40 object-contain mid:max-w-56';
</script>

<template>
  <Link
    href="/"
    :as="EldraRouterLink"
    :underline="false"
    :aria-label="shopName ? t('nav.home', { name: shopName }) : t('pages.home')"
    class="inline-flex min-h-11 min-w-0 items-center text-inherit"
    :classes="{ label: 'grid min-w-0 items-center justify-items-center *:[grid-area:1/1]' }"
  >
    <span v-if="logoUrl" class="on-page"><img :src="logoUrl" alt="" :class="LOGO" /></span>
    <span
      class="shop-name [overflow-wrap:anywhere]"
      :class="[logoUrl && 'on-picture', lightLogoUrl && 'pr-0']"
    >
      <img v-if="logoUrl && lightLogoUrl" :src="lightLogoUrl" alt="" :class="LOGO" />
      <template v-else>{{ shopName ? name : t('pages.home') }}</template>
    </span>
  </Link>
</template>
