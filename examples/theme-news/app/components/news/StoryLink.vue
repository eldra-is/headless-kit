<script setup lang="ts">
/** The one link of a story, in its headline. It covers the whole story, which must be `relative`. */
import { Link } from '@eldrajs/ui';
import EldraRouterLink from '../EldraRouterLink.vue';

defineProps<{ to: string }>();
</script>

<template>
  <Link :href="to" :as="EldraRouterLink" :underline="false" class="stretched text-inherit"
    ><slot
  /></Link>
</template>
