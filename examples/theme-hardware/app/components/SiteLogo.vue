<script setup lang="ts">
/** The shop's name beside its mark, or the merchant's own logo in their place. */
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
    :aria-label="logoUrl || !name ? t('nav.home', { name }) : undefined"
    class="font-heading mid:text-[1.625rem] inline-flex min-h-11 items-center text-[1.375rem] leading-tight font-extrabold tracking-[-0.01em] text-inherit hover:no-underline active:no-underline"
    :classes="{ label: 'flex items-center gap-2.5 mid:gap-3 min-w-0' }"
  >
    <img v-if="logoUrl" :src="logoUrl" alt="" class="h-11 w-auto max-w-56 object-contain" />
    <template v-else>
      <svg class="mid:size-11 size-10 shrink-0" viewBox="0 0 44 44" aria-hidden="true">
        <rect width="44" height="44" rx="11" class="fill-signal" />
        <path class="fill-signal-contrast" d="M13 8h18v6h-6v13h-6V14h-6zM8 29h28v7H8z" />
      </svg>
      <span class="logo-name tiny:text-lg tiny:leading-[1.05] line-clamp-2 min-w-0">{{
        name
      }}</span>
    </template>
  </Link>
</template>
