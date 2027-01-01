<script setup lang="ts">
/** The end of every page, with the site's other languages when it has more than one. */
import { computed } from 'vue';
import { Container, Link } from '@eldrajs/ui';
import { useEldraLink, useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { isInternalHref } from '../../app/utils/links';

const props = defineProps<{ entry: EldraBlockEntry<'footer'> }>();
const { data } = useBlockData(props, 'footer');
const { t } = useI18n();
const locales = useEldraLocale();
const resolveLink = useEldraLink();

const links = computed(() =>
  (data.value.links ?? []).flatMap((value) => {
    const link = resolveLink(value);
    return link?.href && link.label ? [{ href: link.href, label: link.label }] : [];
  })
);
const otherLocales = computed(() => locales.supported.filter((tag) => tag !== locales.active));
</script>

<template>
  <footer class="border-border border-t py-10">
    <Container width="wide" class="flex flex-col gap-6">
      <nav v-if="links.length > 0" :aria-label="t('footer.nav')">
        <ul class="flex flex-wrap gap-x-6 gap-y-3">
          <li v-for="link in links" :key="link.href">
            <Link :href="link.href" :as="isInternalHref(link.href) ? EldraRouterLink : undefined">{{
              link.label
            }}</Link>
          </li>
        </ul>
      </nav>
      <nav v-if="otherLocales.length > 0" :aria-label="t('header.language')">
        <ul class="flex flex-wrap gap-x-6 gap-y-3">
          <li v-for="tag in otherLocales" :key="tag">
            <Link :href="locales.switchPath(tag)" :lang="tag" :hreflang="tag">{{
              locales.name(tag)
            }}</Link>
          </li>
        </ul>
      </nav>
      <p v-if="data.legalText" class="text-muted text-sm">{{ data.legalText }}</p>
    </Container>
  </footer>
</template>
