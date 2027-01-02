<script setup lang="ts">
/** A link that stands alone under or beside a list. */
import { Link } from '@eldrajs/ui';
import EldraRouterLink from '../EldraRouterLink.vue';
import { isInternalHref } from '../../utils/links';

defineProps<{ href: string }>();
</script>

<template>
  <Link
    :href="href"
    :as="isInternalHref(href) ? EldraRouterLink : undefined"
    variant="standalone"
    class="min-h-11 decoration-current underline-offset-[0.25em]"
    ><slot
  /></Link>
</template>
