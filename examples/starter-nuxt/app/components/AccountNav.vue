<script setup lang="ts">
/**
 * The three account pages, as a row of links under an account block's heading, the current one
 * marked with `aria-current="page"`.
 */
import { computed } from 'vue';
import { Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { ACCOUNT_PATHS } from '../storefront/account';
import EldraRouterLink from './EldraRouterLink.vue';

const props = defineProps<{ current: 'profile' | 'orders' | 'addresses' }>();
const { t } = useI18n();

const items = computed(() => [
  { key: 'profile' as const, href: ACCOUNT_PATHS.profile, label: t('account.nav.profile') },
  { key: 'orders' as const, href: ACCOUNT_PATHS.orders, label: t('account.nav.orders') },
  { key: 'addresses' as const, href: ACCOUNT_PATHS.addresses, label: t('account.nav.addresses') },
]);
</script>

<template>
  <nav :aria-label="t('account.nav.label')" class="border-border mb-8 border-b">
    <ul class="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
      <li v-for="item in items" :key="item.key">
        <Link
          :href="item.href"
          :as="EldraRouterLink"
          variant="standalone"
          :underline="false"
          :aria-current="item.key === props.current ? 'page' : undefined"
          :class="
            item.key === props.current
              ? 'border-primary text-text -mb-px inline-block border-b-2 pb-3 font-semibold'
              : 'text-muted hover:text-text -mb-px inline-block border-b-2 border-transparent pb-3'
          "
        >
          {{ item.label }}
        </Link>
      </li>
    </ul>
  </nav>
</template>
