<script setup lang="ts">
/**
 * The top of every page: the shop's name, a search field that is always open, the account and the cart;
 * under them the departments, behind one button and in a row, and the opening hours of today.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Button, Container, Link, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import SiteLogo from '../../app/components/SiteLogo.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStickyHeader } from '../../app/composables/useStickyHeader';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { isOfShop } from '../../app/utils/shopLinks';
import type { MenuDepartment } from './parts/departments';
import HoursLine from './parts/HoursLine.vue';
import MenuDrawer from './parts/MenuDrawer.vue';
import MenuPanel from './parts/MenuPanel.vue';
import SearchField from './parts/SearchField.vue';
import SideMenu from './parts/SideMenu.vue';

/** How many departments and links under each: a side menu has room for many. */
const MOST = { side: { items: 20, under: 20 }, panel: { items: 6, under: 8 } } as const;
const MAX_IN_ROW = 6;
const MAX_LINKS = 4;
/** From this width the menu is the one of its style; below it, a drawer. */
const WIDE = { side: '(width > 50rem)', panel: '(width > 68.75rem)' } as const;

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> & { shop?: boolean } }>();
/** `NotFound.vue` says `false` on a site that sells nothing: no account, wishlist or cart. */
const shop = computed(() => props.entry.shop !== false);
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const editing = useEditing();
const { account, cart, route } = useStorefront();
const { themeLink, themeLinks } = useThemeLinks();

const style = computed(() => (data.value.menuStyle === 'panel' ? 'panel' : 'side'));
const departments = computed<MenuDepartment[]>(() =>
  (data.value.departments ?? []).slice(0, MOST[style.value].items).flatMap((department) => {
    const link = themeLink(department.link);
    if (link === null || link.label === '') return [];
    return [
      {
        link,
        picture: department.picture?.url,
        pegboard: department.pegboard === true,
        links: themeLinks(department.links).slice(0, MOST[style.value].under),
      },
    ];
  })
);
const links = computed(() => themeLinks(data.value.links).slice(0, MAX_LINKS));
const more = computed(() => {
  const own = themeLinks(data.value.moreLinks)
    .filter(({ href }) => shop.value || !isOfShop(href))
    .slice(0, MAX_LINKS);
  return own.length > 0 ? own : links.value;
});
const hours = computed(() => themeLink(data.value.hoursLink));
const row = computed(() => [
  ...links.value,
  ...departments.value.slice(0, MAX_IN_ROW).map(({ link }) => link),
]);
const everyDepartment = computed(() =>
  departments.value.flatMap((department) => [...department.links, department.link])
);
function isCurrent(href: string): boolean {
  const path = (route.path ?? '').replace(/\/$/, '');
  return href !== '/' && (path === href || path.startsWith(`${href}/`));
}

const panelOpen = ref(false);
const sideOpen = ref(false);
const drawerOpen = ref(false);
const root = ref<HTMLElement | null>(null);
const menuButton = ref<HTMLElement | null>(null);
function toggleMenu(): void {
  if (!window.matchMedia(WIDE[style.value]).matches) drawerOpen.value = true;
  else if (style.value === 'side') sideOpen.value = true;
  else panelOpen.value = !panelOpen.value;
}
/** The search field of the small bar on a phone, which has room for its button only. */
const fieldOpen = ref(false);
async function openField(): Promise<void> {
  fieldOpen.value = true;
  await nextTick();
  root.value?.querySelector<HTMLElement>('input')?.focus();
}
async function closeField(): Promise<void> {
  fieldOpen.value = false;
  await nextTick();
  root.value?.querySelector<HTMLElement>('[data-search]')?.focus();
}
/** What is under the menu cannot be seen, so the menu closes when Tab leaves the header. */
function onFocusOut(event: FocusEvent): void {
  onBarFocusOut(event);
  const { relatedTarget } = event;
  if (relatedTarget instanceof Node && root.value?.contains(relatedTarget)) return;
  fieldOpen.value = false;
  if (relatedTarget !== null) panelOpen.value = false;
}
/** Also where the link leads to the page one is on, or only to another filter or part of it. */
function onPanelPress(event: MouseEvent): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.target instanceof Element && event.target.closest('a')) panelOpen.value = false;
}
const {
  barAttributes,
  placeStyle,
  onFocusIn,
  onFocusOut: onBarFocusOut,
} = useStickyHeader({
  bar: root,
  sticky: () => data.value.scroll !== 'page',
  inUse: () => panelOpen.value || sideOpen.value || drawerOpen.value || fieldOpen.value,
  scrollPadding: '6rem',
  shrinks: true,
  returns: () => data.value.scroll === 'returns',
});
function closePanel(): void {
  if (fieldOpen.value) void closeField();
  if (!panelOpen.value) return;
  panelOpen.value = false;
  menuButton.value?.querySelector('button')?.focus();
}
watch(
  () => route.path,
  () => {
    panelOpen.value = false;
    sideOpen.value = false;
    drawerOpen.value = false;
    fieldOpen.value = false;
  }
);

// The built page is the same for everyone, so the visitor's own count waits for the browser.
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const count = computed(() => (mounted.value ? cart.count.value : 0));
const hasDrawer = computed(() => cart.drawerAvailable.value);
function openCart(): void {
  if (!editing.value && hasDrawer.value) cart.drawerOpen.value = true;
}
const TOOL =
  'min-w-11 min-h-11 inline-flex items-center justify-center gap-2 px-0 text-base font-semibold whitespace-nowrap';
/** By the room the header has in rem, so that larger text leaves the icons and not the words. */
const WORD = 'sr-only @min-[50.0625rem]:not-sr-only';
</script>

<template>
  <div :style="placeStyle">
    <header
      ref="root"
      v-bind="barAttributes"
      class="site-header header-still @container"
      :class="[!placeStyle && 'relative z-20', data.barShape === 'floating' && 'bar-floats']"
      :data-panel="panelOpen || fieldOpen ? '' : undefined"
      @keydown.esc="closePanel"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <Container width="wide">
        <div
          class="header-top mid:flex-nowrap mid:gap-x-5 mid:pt-3 flex flex-wrap items-center gap-x-2 pt-2"
        >
          <SiteLogo
            :name="data.brandText"
            :logo-url="data.brandLogo?.url"
            class="mid:h-13 mid:flex-none h-12 min-w-0 flex-[1_1_0]"
            :class="fieldOpen && 'hidden!'"
          />
          <span ref="menuButton" class="mid:block hidden shrink-0">
            <Button
              type="button"
              variant="primary"
              size="sm"
              :aria-haspopup="style === 'side' ? 'dialog' : undefined"
              :aria-expanded="panelOpen || sideOpen || drawerOpen ? 'true' : 'false'"
              class="menu-button pr-5 pl-4 text-base"
              @click="toggleMenu"
            >
              <template #leadingIcon
                ><EldraIcon :name="panelOpen ? 'x' : 'menu-2'" size="md"
              /></template>
              {{ panelOpen ? t('nav.close') : t('nav.products') }}
            </Button>
          </span>
          <MenuPanel
            v-if="panelOpen"
            @click="onPanelPress"
            :departments="departments"
            :more="more"
          />
          <SearchField
            :departments="everyDepartment"
            class="mid:order-none mid:w-auto mid:flex-1"
            :class="
              fieldOpen ? 'min-w-0 flex-1' : 'not-mid:header-leaves mid:mt-0 order-5 mt-1.5 w-full'
            "
          />
          <span class="header-slot grid shrink-0 *:[grid-area:1/1]">
            <Link
              v-if="shop && !account.signInUnavailable.value"
              href="/account"
              :as="EldraRouterLink"
              :underline="false"
              :class="TOOL"
              class="soft-line not-mid:header-leaves"
              :classes="{ label: 'inline-flex items-center gap-2' }"
            >
              <EldraIcon name="user" size="md" /><span :class="WORD">{{
                t('header.account')
              }}</span>
            </Link>
            <Button
              type="button"
              variant="ghost"
              icon-only
              data-search
              :label="fieldOpen ? t('ui.closeSearch') : t('searchBar.submit')"
              class="header-comes mid:hidden inline-flex size-11 hover:bg-transparent"
              @mousedown.prevent
              @click="fieldOpen ? closeField() : openField()"
            >
              <template #leadingIcon
                ><EldraIcon :name="fieldOpen ? 'x' : 'search'" size="md"
              /></template>
            </Button>
          </span>
          <Button
            v-if="shop"
            type="button"
            variant="ghost"
            :href="hasDrawer ? undefined : '/cart'"
            :as="hasDrawer ? undefined : EldraRouterLink"
            :aria-haspopup="hasDrawer ? 'dialog' : undefined"
            :class="[TOOL, fieldOpen && 'hidden!']"
            class="soft-line shrink-0 rounded-sm hover:bg-transparent"
            :classes="{ label: 'inline-flex items-center gap-2' }"
            @click="openCart"
          >
            <EldraIcon name="shopping-bag" size="md" /><span :class="WORD">{{
              t('header.cart')
            }}</span>
            <span
              class="bg-signal text-signal-contrast inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm font-bold"
              ><VisuallyHidden>{{ t('nav.cartCount') }}{{ ' ' }}</VisuallyHidden
              >{{ count }}</span
            >
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon-only
            aria-haspopup="dialog"
            :label="t('nav.products')"
            class="menu-button mid:hidden size-11 shrink-0"
            :class="fieldOpen && 'hidden!'"
            @click="toggleMenu"
          >
            <template #leadingIcon><EldraIcon name="menu-2" size="md" /></template>
          </Button>
        </div>
        <nav
          :aria-label="t('header.primary')"
          class="header-row header-leaves mid:gap-7 mid:pt-2 mid:pb-3 flex items-center gap-3 pt-1 pb-2"
          :class="fieldOpen && 'hidden'"
        >
          <ul class="wide:flex hidden items-center gap-7">
            <li v-for="(link, nth) in row" :key="nth">
              <Link
                :href="link.href"
                :as="link.as"
                :underline="false"
                :aria-current="isCurrent(link.href) ? 'page' : undefined"
                class="soft-line aria-[current=page]:soft-line-shown inline-flex min-h-11 items-center font-semibold whitespace-nowrap aria-[current=page]:decoration-[3px] aria-[current=page]:underline-offset-8"
                >{{ link.label }}</Link
              >
            </li>
          </ul>
          <HoursLine v-if="hours" :link="hours" :shop="data.hoursShop" class="wide:ml-auto" />
        </nav>
      </Container>
      <SideMenu v-if="style === 'side'" v-model="sideOpen" :items="departments" :more="more" />
      <MenuDrawer
        v-model="drawerOpen"
        :departments="departments"
        :more="more"
        :account="shop && !account.signInUnavailable.value"
        :wishlist="shop"
      />
      <div
        v-if="panelOpen"
        class="bg-overlay absolute inset-x-0 top-full -z-10 h-screen"
        @click="closePanel"
      />
    </header>
  </div>
</template>
