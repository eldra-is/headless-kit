<script setup lang="ts">
/** The top of every page: the name, the main links, search, the account and the cart. */
import { computed, onMounted, ref } from 'vue';
import { Button, Container, Link } from '@eldrajs/ui';
import { useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useStickyHeader } from '../../app/composables/useStickyHeader';
import { useStorefront } from '../../app/composables/useStorefront';
import { isInternalHref, SEARCH_PATH } from '../../app/utils/links';

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> & { shop?: boolean } }>();
/** `NotFound.vue` says `false` on a site that sells nothing. */
const shop = computed(() => props.entry.shop !== false);
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const resolveLink = useEldraLink();

const links = computed(() =>
  (data.value.links ?? []).flatMap((value) => {
    const link = resolveLink(value);
    return link?.href && link.label ? [{ href: link.href, label: link.label }] : [];
  })
);

const { account, cart } = useStorefront();
// The built page is the same for everyone, so the visitor's own count waits for the browser.
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const count = computed(() => (mounted.value ? cart.count.value : 0));

/** It stays with the page as a bar: what only one of the two has gets `header-leaves` or `header-comes`. */
const root = ref<HTMLElement | null>(null);
const { barAttributes, placeStyle, onFocusIn, onFocusOut } = useStickyHeader({
  bar: root,
  sticky: () => data.value.scroll !== 'page',
  inUse: () => false,
  scrollPadding: '5rem',
  shrinks: true,
  returns: () => data.value.scroll === 'returns',
});
</script>

<template>
  <div :style="placeStyle">
    <header
      ref="root"
      v-bind="barAttributes"
      class="header-still"
      :class="[!placeStyle && 'relative z-20', data.barShape === 'floating' && 'bar-floats']"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <Container width="wide" class="flex flex-wrap items-center gap-x-8 gap-y-3 py-3">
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
        <div class="ml-auto flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link :href="SEARCH_PATH" :as="EldraRouterLink" variant="standalone">{{
            t('header.search')
          }}</Link>
          <Link
            v-if="shop && !account.signInUnavailable.value"
            href="/account"
            :as="EldraRouterLink"
            variant="standalone"
            >{{ t('header.account') }}</Link
          >
          <Button
            v-if="shop"
            variant="outline"
            size="sm"
            aria-haspopup="dialog"
            @click="cart.drawerOpen.value = true"
            >{{ t('header.cart') }}{{ count > 0 ? ` (${count})` : '' }}</Button
          >
        </div>
      </Container>
    </header>
  </div>
</template>
