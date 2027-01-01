<script setup lang="ts">
/** The top of every page: the name and the main links. */
import { computed } from 'vue';
import { Container, Link } from '@eldrajs/ui';
import { useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { isInternalHref } from '../../app/utils/links';

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> }>();
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const resolveLink = useEldraLink();

const links = computed(() =>
  (data.value.links ?? []).flatMap((value) => {
    const link = resolveLink(value);
    return link?.href && link.label ? [{ href: link.href, label: link.label }] : [];
  })
);
</script>

<template>
  <header class="border-border border-b py-4">
    <Container width="wide" class="flex flex-wrap items-center gap-x-8 gap-y-3">
      <Link href="/" :as="EldraRouterLink" variant="standalone" class="text-lg font-semibold">{{
        data.brandText || t('breadcrumbs.home')
      }}</Link>
      <nav v-if="links.length > 0" :aria-label="t('header.primary')">
        <ul class="flex flex-wrap gap-x-6 gap-y-2">
          <li v-for="link in links" :key="link.href">
            <Link
              :href="link.href"
              :as="isInternalHref(link.href) ? EldraRouterLink : undefined"
              variant="standalone"
              >{{ link.label }}</Link
            >
          </li>
        </ul>
      </nav>
    </Container>
  </header>
</template>
