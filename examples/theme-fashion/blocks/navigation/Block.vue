<script setup lang="ts">
/** The top of every page: the departments, the shop's name in the middle, and search, wishlist and cart. It
 *  lies on the picture that opens a page (`main.css`, `.site-header`), and is white everywhere else. Once
 *  the page has moved a little it is a small white bar that floats on it. */
import { computed, onMounted, ref, watch } from 'vue';
import { Button, Link, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ShopWordSource from '../../app/components/ShopWordSource.vue';
import SiteLogo from '../../app/components/SiteLogo.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductCount } from '../../app/composables/useProductCount';
import { useStickyHeader } from '../../app/composables/useStickyHeader';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { SEARCH_PATH } from '../../app/utils/links';
import { isOfShop } from '../../app/utils/shopLinks';
import { groundOf, opensMenu, type Department } from './parts/menu';
import MenuDialog from './parts/MenuDialog.vue';
import SearchDialog from './parts/SearchDialog.vue';

const MAX_DEPARTMENTS = 5;
const MAX_UNDER = 7;
const MAX_PICTURES = 2;
const MAX_LINKS = 4;

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> & { shop?: boolean } }>();
/** `NotFound.vue` says `false` on a site that sells nothing: no account, wishlist or cart. */
const shop = computed(() => props.entry.shop !== false);
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const editing = useEditing();
const { account, cart, route } = useStorefront();
const { themeLink, themeLinks } = useThemeLinks();
const countOf = useProductCount();

const departments = computed<Department[]>(() =>
  (data.value.menuItems ?? []).slice(0, MAX_DEPARTMENTS).flatMap((item, index) => {
    const link = themeLink(item.link, item.label);
    if (link === null || link.label === '') return [];
    return [
      {
        link,
        links: themeLinks(item.links).slice(0, MAX_UNDER),
        ground: groundOf(item.colour, index),
        pictures: (item.pictures ?? []).slice(0, MAX_PICTURES).flatMap((tile) => {
          const to = themeLink(tile.link, tile.label);
          return to === null || to.label === '' ? [] : [{ link: to, picture: tile.picture }];
        }),
      },
    ];
  })
);
/** Beside a plain link a word that opens a menu says so; where all of them do, nothing has to. */
const mixed = computed(() => departments.value.some((one) => !opensMenu(one)));
const caretOf = (one: Department): string => (mixed.value && opensMenu(one) ? 'opens-menu' : '');
const more = computed(() =>
  themeLinks(data.value.menuLinks)
    .filter(({ href }) => shop.value || !isOfShop(href))
    .filter(({ href }) => !account.signInUnavailable.value || !href.endsWith('/account'))
    .slice(0, MAX_LINKS)
);
const terms = computed(() => themeLinks(data.value.searchLinks).slice(0, MAX_LINKS));

// The built page is the same for everyone, so the visitor's own count waits for the browser. Until then a
// department is a link, which is what it stays where no script runs.
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const count = computed(() => (mounted.value ? cart.count.value : 0));

const root = ref<HTMLElement | null>(null);
const menuOpen = ref(false);
const shown = ref(0);
const searchOpen = ref(false);
/** A plain link has no menu to open on. */
const firstMenu = computed(() => Math.max(0, departments.value.findIndex(opensMenu)));
function openMenu(index: number): void {
  shown.value = index;
  menuOpen.value = true;
}
/** The link leads to the search page, for a new tab and for a page without scripts. Caught before the router. */
function openSearch(event: MouseEvent): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  searchOpen.value = true;
}
const { barAttributes, placeStyle, onFocusIn, onFocusOut } = useStickyHeader({
  bar: root,
  sticky: () => data.value.scroll !== 'page',
  inUse: () => menuOpen.value || searchOpen.value,
  scrollPadding: '6rem',
  shrinks: true,
  returns: () => data.value.scroll === 'returns',
});
const hasDrawer = computed(() => cart.drawerAvailable.value);
function openCart(): void {
  if (!editing.value && hasDrawer.value) cart.drawerOpen.value = true;
}
watch(
  () => [route.path, route.query],
  () => {
    menuOpen.value = false;
    searchOpen.value = false;
  }
);

const inRow = computed(() => data.value.menuStyle !== 'button');
const WORD =
  'h-auto min-h-11 border-0 px-0 text-base font-semibold text-inherit underline-hover hover:bg-transparent';
const ICON = 'header-icon relative size-11 @roomy:w-[2.5625rem] text-inherit hover:bg-transparent';
</script>

<template>
  <div :style="placeStyle" class="header-place @container">
    <header
      ref="root"
      v-bind="barAttributes"
      class="site-header tiny:gap-x-0 grid grid-cols-[minmax(min-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] items-center gap-x-2"
      :class="[
        data.barShape === 'full' && 'bar-full',
        data.overPicture === false && 'header-above',
      ]"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <ShopWordSource :name="data.brandText" />
      <nav class="header-lead" :aria-label="t('nav.primary')">
        <ul v-if="inRow" class="@roomy:flex hidden flex-wrap gap-x-5">
          <li v-for="(department, index) in departments" :key="index">
            <Link
              v-if="!mounted || !opensMenu(department)"
              :href="department.link.href"
              :as="department.link.as"
              class="underline-hover inline-flex min-h-11 items-center text-base font-semibold text-inherit"
              :class="caretOf(department)"
              >{{ department.link.label }}</Link
            >
            <Button
              v-else
              type="button"
              variant="ghost"
              aria-haspopup="dialog"
              :class="[WORD, caretOf(department)]"
              @click="openMenu(index)"
              >{{ department.link.label }}</Button
            >
          </li>
        </ul>
        <Button
          v-if="!inRow"
          type="button"
          variant="ghost"
          aria-haspopup="dialog"
          :class="WORD"
          class="@max-roomy:hidden"
          @click="openMenu(firstMenu)"
          >{{ t('nav.menu') }}</Button
        >
        <Button
          type="button"
          variant="ghost"
          icon-only
          aria-haspopup="dialog"
          :label="t('nav.menu')"
          :class="ICON"
          class="@roomy:hidden"
          @click="openMenu(firstMenu)"
        >
          <template #leadingIcon><EldraIcon name="menu" size="md" /></template>
        </Button>
      </nav>
      <SiteLogo
        :name="data.brandText"
        :logo-url="data.brandLogo?.url"
        :light-logo-url="data.brandLogoLight?.url"
      />
      <div class="header-tail flex justify-end">
        <Button
          variant="ghost"
          icon-only
          :href="SEARCH_PATH"
          :as="EldraRouterLink"
          aria-haspopup="dialog"
          :label="t('nav.search')"
          :class="ICON"
          @click.capture="openSearch"
        >
          <template #leadingIcon><EldraIcon name="search" size="md" /></template>
        </Button>
        <Button
          v-if="shop"
          variant="ghost"
          icon-only
          href="/wishlist"
          :as="EldraRouterLink"
          :label="t('pages.wishlist')"
          :class="ICON"
          class="@max-roomy:hidden"
        >
          <template #leadingIcon><EldraIcon name="heart" size="md" /></template>
        </Button>
        <Button
          v-if="shop"
          variant="ghost"
          :type="hasDrawer ? 'button' : undefined"
          :href="hasDrawer ? undefined : '/cart'"
          :as="hasDrawer ? undefined : EldraRouterLink"
          :aria-haspopup="hasDrawer ? 'dialog' : undefined"
          class="px-0"
          :class="ICON"
          @click="openCart"
        >
          <EldraIcon name="shopping-bag" size="md" />
          <VisuallyHidden
            >{{ t('pages.cart')
            }}<template v-if="count > 0">, {{ countOf(count) }}</template></VisuallyHidden
          >
          <span
            v-if="count > 0"
            aria-hidden="true"
            class="absolute top-[0.45rem] right-1 text-xs leading-none font-medium"
            >{{ count }}</span
          >
        </Button>
      </div>
      <MenuDialog
        v-model="menuOpen"
        v-model:shown="shown"
        :departments="departments"
        :more="more"
        :name="data.brandText"
      />
      <SearchDialog v-model="searchOpen" :terms="terms" />
    </header>
  </div>
</template>
