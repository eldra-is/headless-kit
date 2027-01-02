<script setup lang="ts">
/** The top of every page: the name, the main links and the site in its other languages. Once the page has
 *  moved a little it is a small bar that floats on it, with the button of the menu beside the links. */
import { computed, ref } from 'vue';
import { Button, Container, Link, NavMenu, type NavMenuItem } from '@eldrajs/ui';
import { useEldraLink, useEldraLocale, usePublishedPages } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { useStickyHeader } from '../../app/composables/useStickyHeader';
import { authorText } from '../../app/utils/authorText';
import { phoneHref } from '../../app/utils/contact';

const MAX_LINKS = 6;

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
  (data.value.links ?? []).slice(0, MAX_LINKS).flatMap((value) => {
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
const name = computed(() => authorText(data.value.brandText) || t('breadcrumbs.home'));
const LOGO = { frame: 'max-h-11 bg-transparent' };

const languages = computed(() =>
  locales.supported
    .filter((tag) => tag !== locales.active)
    .map((tag) => ({
      tag,
      href: locales.switchPath(tag),
      name: te('header.ownName', tag) ? t('header.ownName', 1, { locale: tag }) : locales.name(tag),
    }))
);

const root = ref<HTMLElement | null>(null);
const drawerOpen = ref(false);
const { barAttributes, placeStyle, onFocusIn, onFocusOut } = useStickyHeader({
  bar: root,
  sticky: () => data.value.scroll !== 'page',
  inUse: () => drawerOpen.value,
  scrollPadding: '7rem',
  shrinks: true,
  returns: () => data.value.scroll === 'returns',
});

const inRow = computed(() => data.value.menuStyle !== 'button');
/** On a large screen the lines of the menu start under the name. */
const wide =
  '@big:px-[max(var(--eldra-gutter-desktop),50%-var(--page-width)/2+var(--eldra-gutter-desktop))]';
const menuClasses = computed(() => ({
  nav: inRow.value ? 'hidden @big:block' : 'hidden',
  list: 'gap-x-5 gap-y-2',
  link: 'swipe-line-self text-body min-h-11 px-0 font-semibold hover:bg-transparent',
  toggle:
    'text-body -mr-2 h-11 w-auto gap-2 px-2 font-semibold hover:bg-transparent hover:underline ' +
    (inRow.value ? '@big:hidden' : '@big:mr-0'),
  drawer: 'bg-background border-t-0',
  drawerBody: `px-[var(--eldra-gutter-mobile)] @tablet:px-[var(--eldra-gutter-tablet)] ${wide}`,
  drawerItem: 'border-t border-b-0 border-border',
  drawerLink: 'font-heading min-h-16 py-2 text-[1.875rem] font-normal',
  drawerFooter: `${wide} mt-0 items-start gap-3 bg-background px-[var(--eldra-gutter-mobile)] pt-6 pb-8 @tablet:px-[var(--eldra-gutter-tablet)]`,
}));
</script>

<template>
  <div :style="placeStyle" class="header-place">
    <header
      ref="root"
      v-bind="barAttributes"
      class="site-header text-text @container"
      :class="[
        data.barShape === 'full' && 'bar-full',
        data.overPicture === false && 'header-above',
      ]"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <Container
        width="wide"
        class="@tablet:min-h-19 flex min-h-15 items-center justify-between gap-4"
      >
        <Link
          href="/"
          :as="EldraRouterLink"
          variant="standalone"
          :underline="false"
          :aria-label="data.brandLogo?.url ? name : undefined"
          class="site-name hotel-name flex min-h-11 items-center"
          :classes="{ label: 'grid items-center' }"
          :class="!data.brandLogo?.url && '-ml-[0.04em]'"
        >
          <template v-if="data.brandLogo?.url">
            <span class="on-page"
              ><UiImage
                :src="data.brandLogo.url"
                alt=""
                fit="contain"
                sizes="200px"
                :classes="LOGO"
            /></span>
            <span class="on-picture"
              ><UiImage
                v-if="data.brandLogoLight?.url"
                :src="data.brandLogoLight.url"
                alt=""
                fit="contain"
                sizes="200px"
                :classes="LOGO"
              /><template v-else>{{ name }}</template></span
            >
          </template>
          <template v-else>{{ name }}</template>
        </Link>

        <div class="@big:flex-wrap flex items-center justify-end gap-x-8 gap-y-2">
          <NavMenu
            v-if="links.length > 0 || cta || phone || languages.length > 0"
            v-model:drawer-open="drawerOpen"
            class="static"
            :items="links"
            :link-as="EldraRouterLink"
            :aria-label="t('header.primary')"
            :collapse-below="inRow ? '@content' : 'always'"
            drawer-mode="inline"
            :classes="menuClasses"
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
                class="button-fits @big:hidden w-full"
                @click="close"
                >{{ cta.label }}</Button
              >
              <Link
                v-if="phone"
                :href="phoneHref(phone)"
                variant="standalone"
                :underline="false"
                class="swipe-line flex min-h-11 items-center font-normal"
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
                class="swipe-line flex min-h-11 items-center font-normal"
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
            :class="inRow && '@big:inline-flex'"
            class="swipe-line hidden min-h-11 items-center font-semibold"
            >{{ language.name }}</Link
          >
          <Button
            v-if="cta"
            v-bind="cta.to"
            variant="primary"
            size="md"
            :data-goes-to="cta.to.href"
            class="header-button @big:inline-flex -mr-[calc(var(--bar-side)-var(--button-gap))] hidden h-14 px-6"
            >{{ cta.label }}</Button
          >
        </div>
      </Container>
    </header>
  </div>
</template>
