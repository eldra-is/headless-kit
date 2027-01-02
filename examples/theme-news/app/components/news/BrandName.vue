<script setup lang="ts">
/** The name of the site, a link to its front page: the logo, or the small stone and the name. */
import { Link } from '@eldrajs/ui';
import EldraRouterLink from '../EldraRouterLink.vue';

defineProps<{ name: string; logo?: EldraMedia | null; small?: boolean }>();
</script>

<template>
  <Link
    href="/"
    :as="EldraRouterLink"
    :underline="false"
    class="brand-name font-heading inline-flex min-h-11 min-w-0 items-center leading-none font-bold tracking-[-0.035em] wrap-break-word hover:no-underline"
    :class="small ? 'text-[1.625rem]' : 'mid:text-[2rem] text-[1.75rem]'"
  >
    <img
      v-if="logo?.url"
      :src="logo.url"
      :alt="name"
      :class="small ? 'h-7' : 'h-9'"
      class="w-auto"
    />
    <span v-else class="flex items-center gap-2.25">
      <svg
        viewBox="0 0 20 16"
        aria-hidden="true"
        class="fill-accent h-auto shrink-0"
        :class="small ? 'w-3.5' : 'mid:w-4.25 w-3.75'"
      >
        <path
          d="M7.2 1.1C11.6-.6 17.600 1.700 19 6.300c1.300 4.300-1.800 8.200-6.400 9.100C7.700 16.300 1.800 14.700.5 10.600-.7 6.600 2.800 2.800 7.200 1.100Z"
        />
      </svg>
      {{ name }}
    </span>
  </Link>
</template>
