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

const MAX_ITEMS = 6;
const MAX_UNDER = 5;
const MAX_LINKS = 4;
/** Below this width the menu fills the screen. */
const PHONE = '(width < 40rem)';

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> & { shop?: boolean } }>();
/** `NotFound.vue` says `false` on a site that sells nothing: no account, wishlist or cart. */
const shop = computed(() => props.entry.shop !== false);
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const editing = useEditing();
const { account, cart, route } = useStorefront();
const { themeLink, themeLinks } = useThemeLinks();

const items = computed<MenuItem[]>(() =>
  (data.value.menuItems ?? []).slice(0, MAX_ITEMS).flatMap((item) => {
    const link = themeLink(item.link, item.label);
    if (link === null || link.label === '') return [];
    return [
      {
        link,
        picture: item.picture?.url,
        allLabel: authorText(item.allLabel) || t('nav.seeAll'),
        links: themeLinks(item.links).slice(0, MAX_UNDER),
      },
    ];
  })
);
const menu = useShopMenu();
watch(items, (now) => (menu.value = now), { immediate: true });
const more = computed(() =>
  themeLinks(data.value.menuLinks)
    .filter(({ href }) => shop.value || !isOfShop(href))
    .slice(0, MAX_LINKS)
);

const shops = computed(() => themeLink(data.value.shopsLink));

const panelOpen = ref(false);
const drawerOpen = ref(false);
const searching = ref(false);
const root = ref<HTMLElement | null>(null);
async function toggleMenu(): Promise<void> {
  if (window.matchMedia(PHONE).matches) drawerOpen.value = true;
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
const {
  barAttributes,
  placeStyle,
  onFocusIn,
  onFocusOut: onBarFocusOut,
} = useStickyHeader({
  bar: root,
  sticky: () => data.value.sticky !== false,
  inUse: () => panelOpen.value || drawerOpen.value || searching.value || fieldOpen.value,
  scrollPadding: '6rem',
  shrinks: true,
});
watch(searching, (isSearching) => isSearching && (panelOpen.value = false));
watch(
  () => route.path,
  () => {
    panelOpen.value = false;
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
  'min-h-11 h-auto min-w-13 compact:min-w-11 compact:py-0 flex-col items-center justify-center gap-[3px] rounded-md px-0.5 py-1 text-xs leading-[1.2] font-medium';
const INSIDE = { label: 'flex flex-col items-center gap-[3px]' };
</script>

<template>
  <div :style="placeStyle">
    <header
      ref="root"
      v-bind="barAttributes"
      class="site-header bg-background compact:border-border compact:border-b @container"
      :class="!placeStyle && 'relative z-20'"
      @keydown.esc="closePanel"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <Container
        width="wide"
        class="header-rows mid:gap-5 mid:py-[18px] compact:gap-y-0 compact:py-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 pt-3 pb-3.5"
        :class="
          searching || fieldOpen
            ? 'wide:grid-cols-[auto_minmax(0,1fr)]'
            : 'mid:grid-cols-[auto_minmax(0,1fr)_auto] wide:grid-cols-[auto_auto_minmax(0,1fr)_auto] compact:mid:grid-cols-[auto_auto_minmax(0,1fr)_auto]'
        "
      >
        <SiteLogo
          :name="data.brandText"
          :logo-url="data.brandLogo?.url"
          class="compact:min-w-0"
          :class="(searching || fieldOpen) && 'wide:inline-flex! hidden!'"
        />
        <Button
          type="button"
          variant="primary"
          data-menu
          :aria-expanded="panelOpen ? 'true' : 'false'"
          class="menu-button compact:h-11 bg-text text-background hover:bg-text mid:inline-flex underline-hover hidden justify-self-start px-[22px] font-semibold"
          :class="(searching || fieldOpen) && 'hidden!'"
          @click="toggleMenu"
        >
          <template #leadingIcon
            ><EldraIcon :name="panelOpen ? 'x' : 'menu-2'" size="lg"
          /></template>
          {{ t('nav.products') }}
        </Button>
        <MenuPanel v-if="panelOpen" :items="items" :more="more" />
        <SearchField
          v-model:active="searching"
          :opened="fieldOpen"
          class="wide:col-span-1 wide:row-auto compact:row-start-1 compact:wide:row-auto col-span-full row-start-2"
          :class="
            !searching &&
            !fieldOpen &&
            'compact:hidden compact:mid:flex compact:mid:col-span-1 compact:mid:row-auto'
          "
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
            class="mid:inline-flex compact:hidden hidden"
            :classes="INSIDE"
            ><EldraIcon name="map-pin" size="lg" />{{ shops.label || t('pages.shops') }}</Link
          >
          <Link
            v-if="shop"
            href="/wishlist"
            :as="EldraRouterLink"
            :class="TOOL"
            class="mid:inline-flex compact:hidden hidden"
            :classes="INSIDE"
            ><EldraIcon name="heart" size="lg" />{{ t('header.wishlist') }}</Link
          >
          <Link
            v-if="shop && !account.signInUnavailable.value"
            href="/account"
            :as="EldraRouterLink"
            :class="TOOL"
            class="compact:hidden inline-flex"
            :classes="INSIDE"
            ><EldraIcon name="user" size="lg" />{{ t('header.account') }}</Link
          >
          <Button
            type="button"
            variant="ghost"
            icon-only
            data-search
            :label="t('searchBar.submit')"
            class="compact:inline-flex compact:mid:hidden hidden size-11 hover:bg-transparent"
            @click="openField"
          >
            <template #leadingIcon><EldraIcon name="search" size="lg" /></template>
          </Button>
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
            <EldraIcon name="shopping-cart" size="lg" /><span class="compact:sr-only">{{
              t('header.cart')
            }}</span
            ><span
              class="bg-primary text-primary-contrast absolute -top-0.5 left-[calc(50%+5px)] h-5 min-w-5 rounded-full px-[5px] text-center text-xs leading-5 font-bold"
              >{{ count }}<VisuallyHidden>{{ ' ' }}{{ t('nav.inCart') }}</VisuallyHidden></span
            >
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-haspopup="dialog"
            :class="TOOL"
            class="mid:hidden compact:min-w-11! compact:before:hidden compact:-mr-[0.8125rem] compact:[--eldra-focus-offset:0px] inline-flex min-w-0! px-0! before:absolute before:inset-y-0 before:-right-2.5 before:-left-1 before:content-[''] hover:bg-transparent"
            :classes="INSIDE"
            @click="toggleMenu"
            ><EldraIcon name="menu-2" size="lg" /><span class="compact:sr-only">{{
              t('nav.products')
            }}</span></Button
          >
        </nav>
      </Container>
      <MenuDrawer v-model="drawerOpen" :items="items" :more="more" />
      <div
        v-if="panelOpen || searching"
        class="bg-overlay absolute inset-x-0 top-full -z-10 h-screen"
        @click="closePanel"
      />
    </header>
  </div>
</template>
