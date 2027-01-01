<script setup lang="ts">
/** The top of every page: the name, the main links and the site in its other languages. */
import { computed } from 'vue';
import { Button, Container, Link, NavMenu, type NavMenuItem } from '@eldrajs/ui';
import { useEldraLink, useEldraLocale, usePublishedPages } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { authorText } from '../../app/utils/authorText';
import { phoneHref } from '../../app/utils/contact';

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> }>();
const { data, entryId } = useBlockData(props, 'navigation');
const { t, te } = useI18n();
const locales = useEldraLocale();
const resolveLink = useEldraLink();
const authorLink = useAuthorLink();

/** A room's own page is under the page that compares the rooms, so that one's link is marked there. */
const rooms = usePublishedPages({ block: 'room', fields: [] });
const otherRooms = usePublishedPages({ block: 'room', fields: [], excludeCurrent: true });
const comparison = usePublishedPages({ block: 'room-compare', fields: [], limit: 1 });
const roomsPath = computed(() =>
  rooms.total.value > otherRooms.total.value && comparison.items.value[0]
    ? locales.path(comparison.items.value[0].path)
    : null
);

const links = computed<NavMenuItem[]>(() =>
  (data.value.links ?? []).flatMap((value) => {
    const link = resolveLink(value);
    if (!link?.href || authorText(link.label) === '') return [];
    return [
      {
        label: link.label,
        href: link.href,
        newTab: link.newTab,
        current: link.href === roomsPath.value ? ('true' as const) : undefined,
      },
    ];
  })
);
const cta = computed(() => authorLink(data.value.cta, data.value.ctaLabel));
const phone = computed(() => authorText(data.value.phone));
const brand = computed(() => authorText(data.value.brandText));

const languages = computed(() =>
  locales.supported
    .filter((tag) => tag !== locales.active)
    .map((tag) => ({
      tag,
      href: locales.switchPath(tag),
      name: te('header.ownName', tag) ? t('header.ownName', 1, { locale: tag }) : locales.name(tag),
    }))
);

const MENU_CLASSES = {
  nav: 'hidden @mid:block',
  list: 'gap-x-8 gap-y-2',
  link: 'text-body min-h-11 px-0 font-normal hover:bg-transparent hover:underline hover:underline-offset-[0.45em] aria-[current]:underline aria-[current]:decoration-2 aria-[current]:underline-offset-[0.45em]',
  toggle:
    'text-body -mr-2 h-11 w-auto gap-2 px-2 font-semibold hover:bg-transparent hover:underline @mid:hidden',
  drawer: 'bg-surface border-t-0',
  drawerBody: 'px-4',
  drawerItem: 'border-t border-b-0 border-border',
  drawerLink: 'font-heading min-h-16 py-2 text-[1.875rem] font-normal',
  drawerFooter: 'mt-0 items-start gap-3 bg-surface pt-6 pb-8',
};
</script>

<template>
  <header class="site-header bg-surface text-text @container relative">
    <Container
      width="wide"
      class="@mid:min-h-22 @mid:gap-8 flex min-h-16 items-center justify-between gap-4"
    >
      <Link
        href="/"
        :as="EldraRouterLink"
        variant="standalone"
        :underline="false"
        class="site-name font-heading flex min-h-11 items-center text-[1.75rem] leading-[1.08]"
      >
        <UiImage
          v-if="data.brandLogo?.url"
          :src="data.brandLogo.url"
          :alt="brand || t('breadcrumbs.home')"
          fit="contain"
          sizes="200px"
          :classes="{ frame: 'max-h-11 bg-transparent' }"
        />
        <template v-else>{{ brand || t('breadcrumbs.home') }}</template>
      </Link>

      <div class="@mid:flex-wrap @mid:gap-x-8 @mid:gap-y-2 flex items-center justify-end">
        <NavMenu
          v-if="links.length > 0 || cta || phone || languages.length > 0"
          class="static"
          :items="links"
          :link-as="EldraRouterLink"
          :aria-label="t('header.primary')"
          collapse-below="@tablet"
          drawer-mode="inline"
          :classes="MENU_CLASSES"
        >
          <template #toggle="{ open }">
            {{ open ? t('nav.close') : t('nav.open') }}
            <EldraIcon v-if="open" name="x" size="md" aria-hidden="true" />
          </template>
          <template v-if="cta || phone || languages.length > 0" #drawerFooter="{ close }">
            <Button
              v-if="cta"
              v-bind="cta.to"
              variant="primary"
              size="lg"
              class="button-fits w-full"
              @click="close"
              >{{ cta.label }}</Button
            >
            <Link
              v-if="phone"
              :href="phoneHref(phone)"
              variant="standalone"
              :underline="false"
              class="flex min-h-11 items-center font-normal"
              >{{ phone }}</Link
            >
            <Link
              v-for="language in languages"
              :key="language.tag"
              :href="language.href"
              :lang="language.tag"
              :hreflang="language.tag"
              variant="standalone"
              :underline="false"
              class="flex min-h-11 items-center font-normal"
              >{{ language.name }}</Link
            >
          </template>
        </NavMenu>
        <Link
          v-for="language in languages"
          :key="language.tag"
          :href="language.href"
          :lang="language.tag"
          :hreflang="language.tag"
          variant="standalone"
          :underline="false"
          class="@mid:inline-flex hidden min-h-11 items-center font-normal"
          >{{ language.name }}</Link
        >
      </div>
    </Container>
  </header>
</template>
