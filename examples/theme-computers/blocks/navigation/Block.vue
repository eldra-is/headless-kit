<script setup lang="ts">
/** The top of every page: the shop's name, the categories behind one button, a search field that is
 *  always open, and the shops, the wishlist, the account and the cart. */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Button, Container, Link, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import SiteLogo from '../../app/components/SiteLogo.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useShopMenu } from '../../app/composables/useShopMenu';
import { useStickyHeader } from '../../app/composables/useStickyHeader';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { authorText } from '../../app/utils/authorText';
import { isOfShop } from '../../app/utils/shopLinks';
import type { MenuItem } from './parts/menu';
import MenuDrawer from './parts/MenuDrawer.vue';
import MenuPanel from './parts/MenuPanel.vue';
import SearchField from './parts/SearchField.vue';
import SideMenu from './parts/SideMenu.vue';

/** How many categories and links under each: a side menu has room for many. */
const MOST = { side: { items: 20, under: 20 }, panel: { items: 6, under: 5 } } as const;
const MAX_LINKS = 4;
/** Below this width the menu fills the screen. */
const PHONE = { side: '(width < 48rem)', panel: '(width < 40rem)' } as const;

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> & { shop?: boolean } }>();
/** `NotFound.vue` says `false` on a site that sells nothing: no account, wishlist or cart. */
const shop = computed(() => props.entry.shop !== false);
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const editing = useEditing();
const { account, cart, route } = useStorefront();
const { themeLink, themeLinks } = useThemeLinks();

const style = computed(() => (data.value.menuStyle === 'panel' ? 'panel' : 'side'));
const items = computed<MenuItem[]>(() =>
  (data.value.menuItems ?? []).slice(0, MOST[style.value].items).flatMap((item) => {
    const link = themeLink(item.link, item.label);
    if (link === null || link.label === '') return [];
    return [
      {
        link,
        picture: item.picture?.url,
        allLabel: authorText(item.allLabel) || t('nav.seeAll'),
        links: themeLinks(item.links).slice(0, MOST[style.value].under),
      },
    ];
  })
);
const menu = useShopMenu();
watch(items, (now) => (menu.value = now.slice(0, MOST.panel.items)), { immediate: true });
const more = computed(() =>
  themeLinks(data.value.menuLinks)
    .filter(({ href }) => shop.value || !isOfShop(href))
    .slice(0, MAX_LINKS)
);

const shops = computed(() => themeLink(data.value.shopsLink));

const panelOpen = ref(false);
const sideOpen = ref(false);
const drawerOpen = ref(false);
const searching = ref(false);
const root = ref<HTMLElement | null>(null);
async function toggleMenu(): Promise<void> {
  if (window.matchMedia(PHONE[style.value]).matches) drawerOpen.value = true;
  else if (style.value === 'side') sideOpen.value = true;
  else panelOpen.value = !panelOpen.value;
  if (!panelOpen.value) return;
  await nextTick();
  root.value?.querySelector<HTMLElement>('[data-menu] + nav a')?.focus();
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
function onFocusOut(event: FocusEvent): void {
  onBarFocusOut(event);
  const { relatedTarget } = event;
  if (relatedTarget instanceof Node && root.value?.contains(relatedTarget)) return;
  fieldOpen.value = false;
  if (relatedTarget !== null) panelOpen.value = false;
}
function closePanel(): void {
  if (!panelOpen.value) return;
  panelOpen.value = false;
  root.value?.querySelector<HTMLElement>('[data-menu]')?.focus();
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
  inUse: () =>
    panelOpen.value || sideOpen.value || drawerOpen.value || searching.value || fieldOpen.value,
  scrollPadding: '6rem',
  shrinks: true,
  returns: () => data.value.scroll === 'returns',
});
watch(searching, (isSearching) => isSearching && (panelOpen.value = false));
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
  'underline-hover mid:min-w-18 mid:px-1.5 mid:text-[0.8125rem] tiny:min-w-[46px] relative ' +
  'min-h-11 h-auto min-w-13 flex-col items-center justify-center gap-[3px] rounded-md px-0.5 py-1 text-xs leading-[1.2] font-medium';
const INSIDE = { label: 'flex flex-col items-center gap-[3px]' };
</script>

<template>
  <div :style="placeStyle">
    <header
      ref="root"
      v-bind="barAttributes"
      class="site-header header-still @container"
      :class="[!placeStyle && 'relative z-20', data.barShape === 'floating' && 'bar-floats']"
      :data-panel="panelOpen || searching || fieldOpen ? '' : undefined"
      @keydown.esc="closePanel"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <Container
        width="wide"
        class="header-rows mid:gap-x-5 wide:py-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 pt-2 pb-3.5"
        :class="
          searching || fieldOpen
            ? 'wide:grid-cols-[auto_minmax(0,1fr)]'
            : 'mid:grid-cols-[auto_minmax(0,1fr)_auto] wide:grid-cols-[auto_auto_minmax(0,1fr)_auto] wide:grid-rows-[3.25rem] grid-rows-[3rem]'
        "
      >
        <SiteLogo
          :name="data.brandText"
          :logo-url="data.brandLogo?.url"
          :class="(searching || fieldOpen) && 'wide:inline-flex! hidden!'"
        />
        <Button
          type="button"
          variant="primary"
          data-menu
          :aria-haspopup="style === 'side' ? 'dialog' : undefined"
          :aria-expanded="panelOpen || sideOpen ? 'true' : 'false'"
          class="menu-button bg-text text-background hover:bg-text mid:inline-flex underline-hover hidden justify-self-start px-[22px] font-semibold"
          :class="(searching || fieldOpen) && 'hidden!'"
          @click="toggleMenu"
        >
          <template #leadingIcon
            ><EldraIcon :name="panelOpen ? 'x' : 'menu-2'" size="lg"
          /></template>
          {{ t('nav.products') }}
        </Button>
        <MenuPanel v-if="panelOpen" @click="onPanelPress" :items="items" :more="more" />
        <SearchField
          v-model:active="searching"
          :opened="fieldOpen"
          class="wide:col-span-1 wide:row-auto col-span-full"
          :class="searching || fieldOpen ? 'row-start-1' : 'not-wide:header-leaves row-start-2'"
          @leave="closeField"
        />
        <nav
          :aria-label="t('nav.shortcuts')"
          class="mid:gap-1 flex justify-end"
          :class="(searching || fieldOpen) && 'hidden'"
        >
          <Link
            v-if="shops"
            :href="shops.href"
            :as="shops.as"
            :class="TOOL"
            class="mid:inline-flex hidden"
            :classes="INSIDE"
            ><EldraIcon name="map-pin" size="md" />{{ shops.label || t('pages.shops') }}</Link
          >
          <Link
            v-if="shop"
            href="/wishlist"
            :as="EldraRouterLink"
            :class="TOOL"
            class="mid:inline-flex hidden"
            :classes="INSIDE"
            ><EldraIcon name="heart" size="md" />{{ t('header.wishlist') }}</Link
          >
          <span class="header-slot grid *:[grid-area:1/1]">
            <Link
              v-if="shop && !account.signInUnavailable.value"
              href="/account"
              :as="EldraRouterLink"
              :class="TOOL"
              class="not-wide:header-leaves inline-flex"
              :classes="INSIDE"
              ><EldraIcon name="user" size="md" />{{ t('header.account') }}</Link
            >
            <Button
              type="button"
              variant="ghost"
              data-search
              :class="TOOL"
              class="header-comes wide:hidden inline-flex hover:bg-transparent"
              :classes="INSIDE"
              @click="openField"
              ><EldraIcon name="search" size="md" /><span class="header-word">{{
                t('searchBar.submit')
              }}</span></Button
            >
          </span>
          <Button
            v-if="shop"
            type="button"
            variant="ghost"
            :href="hasDrawer ? undefined : '/cart'"
            :as="hasDrawer ? undefined : EldraRouterLink"
            :aria-haspopup="hasDrawer ? 'dialog' : undefined"
            :class="TOOL"
            class="mid:min-w-[calc(2.5rem+10px)]! mid:px-0! inline-flex hover:bg-transparent"
            :classes="INSIDE"
            @click="openCart"
          >
            <EldraIcon name="shopping-cart" size="md" /><span class="header-word">{{
              t('header.cart')
            }}</span
            ><span
              class="header-count bg-primary text-primary-contrast absolute -top-0.5 left-[calc(50%+3px)] h-5 min-w-5 rounded-full px-[5px] text-center text-xs leading-5 font-bold"
              >{{ count }}<VisuallyHidden>{{ ' ' }}{{ t('nav.inCart') }}</VisuallyHidden></span
            >
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-haspopup="dialog"
            :class="TOOL"
            class="mid:hidden inline-flex min-w-0! px-0! before:absolute before:inset-y-0 before:-right-2.5 before:-left-1 before:content-[''] hover:bg-transparent"
            :classes="INSIDE"
            @click="toggleMenu"
            ><EldraIcon name="menu-2" size="md" /><span class="header-word">{{
              t('nav.products')
            }}</span></Button
          >
        </nav>
      </Container>
      <SideMenu v-if="style === 'side'" v-model="sideOpen" :items="items" :more="more" />
      <MenuDrawer v-model="drawerOpen" :items="items" :more="more" />
      <div
        v-if="panelOpen || searching"
        class="bg-overlay absolute inset-x-0 top-full -z-10 h-screen"
        @click="closePanel"
      />
    </header>
  </div>
</template>
