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

const MAX_DEPARTMENTS = 6;
const MAX_LINKS = 4;
const MAX_UNDER = 8;
/** From this width the menu is a panel under the header; below it, a drawer. */
const WIDE = '(width > 1100px)';

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> & { shop?: boolean } }>();
/** `NotFound.vue` says `false` on a site that sells nothing: no account, wishlist or cart. */
const shop = computed(() => props.entry.shop !== false);
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const editing = useEditing();
const { account, cart, route } = useStorefront();
const { themeLink, themeLinks } = useThemeLinks();

const departments = computed<MenuDepartment[]>(() =>
  (data.value.departments ?? []).slice(0, MAX_DEPARTMENTS).flatMap((department) => {
    const link = themeLink(department.link);
    if (link === null || link.label === '') return [];
    return [
      {
        link,
        picture: department.picture?.url,
        pegboard: department.pegboard === true,
        links: themeLinks(department.links).slice(0, MAX_UNDER),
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
const row = computed(() => [...links.value, ...departments.value.map(({ link }) => link)]);
const everyDepartment = computed(() =>
  departments.value.flatMap((department) => [...department.links, department.link])
);
function isCurrent(href: string): boolean {
  const path = (route.path ?? '').replace(/\/$/, '');
  return href !== '/' && (path === href || path.startsWith(`${href}/`));
}

const panelOpen = ref(false);
const drawerOpen = ref(false);
const root = ref<HTMLElement | null>(null);
const menuButton = ref<HTMLElement | null>(null);
function toggleMenu(): void {
  if (window.matchMedia(WIDE).matches) panelOpen.value = !panelOpen.value;
  else drawerOpen.value = true;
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
const {
  barAttributes,
  placeStyle,
  onFocusIn,
  onFocusOut: onBarFocusOut,
} = useStickyHeader({
  bar: root,
  sticky: () => data.value.sticky !== false,
  inUse: () => panelOpen.value || drawerOpen.value || fieldOpen.value,
  scrollPadding: '6rem',
  shrinks: true,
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
const WORD = 'sr-only mid:not-sr-only compact:sr-only';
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
        class="compact:flex compact:items-center compact:gap-x-2 compact:mid:gap-x-5 compact:py-2"
      >
        <div
          class="mid:flex-nowrap mid:gap-5 mid:pt-5 compact:contents flex flex-wrap items-center gap-x-2 gap-y-2.5 pt-2.5"
        >
          <SiteLogo
            :name="data.brandText"
            :logo-url="data.brandLogo?.url"
            class="mid:mr-0 compact:min-w-0 mr-auto"
            :class="fieldOpen && 'hidden!'"
          />
          <SearchField
            :departments="everyDepartment"
            class="mid:order-none mid:ml-3 mid:w-auto mid:flex-1 compact:order-none order-5 w-full"
            :class="!fieldOpen && 'compact:hidden compact:mid:block'"
          />
          <Button
            type="button"
            variant="ghost"
            icon-only
            data-search
            :label="fieldOpen ? t('ui.closeSearch') : t('searchBar.submit')"
            class="compact:inline-flex compact:mid:hidden hidden size-11 shrink-0 hover:bg-transparent"
            @mousedown.prevent
            @click="fieldOpen ? closeField() : openField()"
          >
            <template #leadingIcon
              ><EldraIcon :name="fieldOpen ? 'x' : 'search'" size="lg"
            /></template>
          </Button>
          <Link
            v-if="shop && !account.signInUnavailable.value"
            href="/account"
            :as="EldraRouterLink"
            :underline="false"
            :class="TOOL"
            class="compact:hidden"
            :classes="{ label: 'inline-flex items-center gap-2' }"
          >
            <EldraIcon name="user" size="lg" /><span :class="WORD">{{ t('header.account') }}</span>
          </Link>
          <Button
            v-if="shop"
            type="button"
            variant="ghost"
            :href="hasDrawer ? undefined : '/cart'"
            :as="hasDrawer ? undefined : EldraRouterLink"
            :aria-haspopup="hasDrawer ? 'dialog' : undefined"
            :class="[TOOL, fieldOpen && 'hidden!']"
            class="shrink-0 rounded-sm hover:bg-transparent hover:underline hover:decoration-2 hover:underline-offset-4"
            :classes="{ label: 'inline-flex items-center gap-2' }"
            @click="openCart"
          >
            <EldraIcon name="shopping-bag" size="lg" /><span :class="WORD">{{
              t('header.cart')
            }}</span>
            <span
              class="bg-signal text-signal-contrast inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm font-bold"
              ><VisuallyHidden>{{ t('nav.cartCount') }}{{ ' ' }}</VisuallyHidden
              >{{ count }}</span
            >
          </Button>
        </div>
        <nav
          :aria-label="t('header.primary')"
          class="header-row compact:contents mid:gap-7 mid:pb-5 flex items-center gap-3 pt-3 pb-4 max-[19rem]:flex-wrap"
        >
          <span ref="menuButton" class="shrink-0" :class="fieldOpen && 'hidden'">
            <Button
              type="button"
              variant="primary"
              size="sm"
              :aria-expanded="panelOpen || drawerOpen ? 'true' : 'false'"
              class="menu-button compact:w-11 compact:gap-0 compact:px-0 compact:mid:w-auto compact:mid:gap-2 compact:mid:pr-5 compact:mid:pl-4 pr-5 pl-4 text-base"
              @click="toggleMenu"
            >
              <template #leadingIcon
                ><EldraIcon :name="panelOpen ? 'x' : 'menu-2'" size="lg"
              /></template>
              <span class="compact:sr-only compact:mid:not-sr-only">{{
                panelOpen ? t('nav.close') : t('nav.products')
              }}</span>
            </Button>
          </span>
          <MenuPanel v-if="panelOpen" :departments="departments" :more="more" />
          <ul class="wide:flex compact:hidden hidden items-center gap-7">
            <li v-for="(link, nth) in row" :key="nth">
              <Link
                :href="link.href"
                :as="link.as"
                :underline="false"
                :aria-current="isCurrent(link.href) ? 'page' : undefined"
                class="inline-flex min-h-11 items-center font-semibold whitespace-nowrap aria-[current=page]:underline aria-[current=page]:decoration-[3px] aria-[current=page]:underline-offset-8"
                >{{ link.label }}</Link
              >
            </li>
          </ul>
          <HoursLine
            v-if="hours"
            :link="hours"
            :shop="data.hoursShop"
            class="compact:hidden ml-auto"
          />
        </nav>
      </Container>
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
