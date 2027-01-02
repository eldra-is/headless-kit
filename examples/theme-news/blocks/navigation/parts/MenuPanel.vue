<script setup lang="ts">
/** The whole menu: the sections in large letters, and the rest of the site beside them. */
import { computed } from 'vue';
import { Container, Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import SiteLinks from '../../../app/components/news/SiteLinks.vue';
import { useLinks } from '../../../app/composables/useLinks';
import { isInternalHref } from '../../../app/utils/links';

const props = defineProps<{ data: EldraBlockData['navigation'] }>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useI18n();
const resolveLinks = useLinks();

const large = computed(() => resolveLinks(props.data.menuLinks));
const small = computed(() => resolveLinks(props.data.moreLinks));
const rows = computed(() => ({ '--rows': Math.ceil(large.value.length / 2) }));

const onClick = (event: MouseEvent): void => {
  if ((event.target as Element).closest('a') !== null) emit('leave');
};
</script>

<template>
  <Container
    as="nav"
    width="wide"
    :aria-label="t('nav.menu')"
    class="mid:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] mid:items-end mid:gap-x-16 mid:gap-y-6 mid:pt-9 mid:pb-12 grid grid-cols-1 gap-5 pt-6 pb-8"
    @click="onClick"
  >
    <ul
      :style="rows"
      class="mid:grid-flow-col mid:grid-cols-2 mid:grid-rows-[repeat(var(--rows),auto)] mid:gap-x-10 mid:gap-y-1 grid min-w-0 grid-cols-1"
    >
      <li v-for="(link, nth) in large" :key="nth" class="min-w-0">
        <Link
          :href="link.href"
          :as="isInternalHref(link.href) ? EldraRouterLink : undefined"
          :underline="false"
          class="menu-link font-heading mid:min-h-16 mid:text-4xl mid:leading-[1.05] broad:text-[2.75rem] broad:leading-[1.05] inline-flex min-h-13 max-w-full items-center text-[2rem] leading-[1.05] font-bold tracking-[-0.03em] wrap-break-word hover:decoration-[0.07em]"
          >{{ link.label }}</Link
        >
      </li>
    </ul>
    <ul
      class="border-border mid:block mid:border-0 mid:pt-0 grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-x-5 border-t pt-3.5"
    >
      <SiteLinks
        :links="small"
        show-locale
        link-class="min-h-11 mid:text-[1.1875rem] font-medium"
      />
    </ul>
  </Container>
</template>
