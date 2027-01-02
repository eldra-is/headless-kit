<script setup lang="ts">
/**
 * The top of every page: the name, the main sections, and two buttons that each open a panel under the
 * header, the search and the whole menu. Once the page has moved a
 * little it is one low row that stays at the top of the window.
 */
import { computed, defineAsyncComponent, ref, toRefs, watch } from 'vue';
import { Button, Link } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import BrandName from '../../app/components/news/BrandName.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useHeaderPanel } from '../../app/composables/useHeaderPanel';
import { iconComponent } from '../../app/composables/iconComponent';
import { useLinks } from '../../app/composables/useLinks';
import { useCurrentPage } from '../../app/composables/useCurrentPage';
import { useListPages, useThisPage } from '../../app/composables/useNews';
import { useStickyHeader } from '../../app/composables/useStickyHeader';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { isInternalHref } from '../../app/utils/links';
import MenuPanel from './parts/MenuPanel.vue';

const SearchPanel = defineAsyncComponent(() => import('./parts/SearchPanel.vue'));

const props = defineProps<{ entry: EldraBlockEntry<'navigation'> }>();
const { data } = useBlockData(props, 'navigation');
const { t } = useI18n();
const locale = useEldraLocale();
const resolveLinks = useLinks();
const page = useCurrentPage();
const { section } = toRefs(useThisPage());
const pages = useListPages();
const uid = useUiId();

const brand = computed(() => authorText(data.value.brandText) || t('breadcrumbs.home'));
const links = computed(() => resolveLinks(data.value.links));
const hasSearch = computed(() => data.value.showSearch !== false && pages.search.value !== null);

/** The section a page is in is marked too, on the articles of it. */
function current(href: string): { 'aria-current'?: 'page' | 'true' } {
  if (href === locale.path(page.path)) return { 'aria-current': 'page' };
  const list = pages.ofSection(section.value);
  return list !== null && href === locale.path(list) ? { 'aria-current': 'true' } : {};
}

const header = ref<HTMLElement | null>(null);
const panel = useHeaderPanel<'menu' | 'search'>(header);
const { open, room } = panel;
const { barAttributes, placeStyle, onFocusIn, onFocusOut } = useStickyHeader({
  bar: header,
  sticky: () => data.value.scroll !== 'page',
  inUse: () => open.value !== null,
  scrollPadding: '6rem',
  shrinks: true,
  returns: () => data.value.scroll === 'returns',
});
watch(
  () => page.path,
  () => panel.close(false)
);

const searchIcon = iconComponent('search');
const menuIcon = iconComponent('menu');
const closeIcon = iconComponent('x');
const TOOL =
  'min-h-11 min-w-11 gap-2 bg-transparent px-0 font-medium hover:bg-transparent hover:underline hover:decoration-[0.07em] hover:underline-offset-[0.14em] active:bg-transparent active:scale-100';
</script>

<template>
  <div :style="placeStyle">
    <header
      ref="header"
      v-bind="barAttributes"
      class="site-header @container"
      :class="[!placeStyle && 'relative', open && 'z-40']"
      :data-panel="open ? '' : undefined"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <div
        class="header-still mid:[--header-small:4.5rem] broad:[--header-small:initial] mid:[--bar-edge:max(2.5rem,50%-37.5rem)] relative z-2 [--bar-edge:1.25rem]"
        :class="data.barShape === 'floating' && 'bar-floats'"
      >
        <div
          class="header-row broad:flex-nowrap broad:min-h-18 broad:gap-x-11 broad:py-0 mid:flex-wrap mid:gap-x-8 mid:px-10 mid:pt-3.5 mid:pb-1.5 mx-auto flex min-h-16 max-w-[80rem] flex-wrap items-center gap-x-5 px-5"
        >
          <BrandName :name="brand" :logo="data.brandLogo" />
          <nav
            v-if="links.length > 0 && data.menuStyle !== 'button'"
            :aria-label="t('nav.sections')"
            class="broad:order-none broad:basis-auto mid:block not-broad:header-leaves order-3 hidden flex-1 basis-full"
          >
            <ul class="flex flex-wrap gap-x-7.5 gap-y-1.5">
              <li v-for="(link, nth) in links" :key="nth">
                <Link
                  :href="link.href"
                  :as="isInternalHref(link.href) ? EldraRouterLink : undefined"
                  :underline="false"
                  class="aria-[current]:decoration-accent inline-flex min-h-11 items-center font-medium aria-[current]:underline aria-[current]:decoration-3 aria-[current]:underline-offset-[0.5em]"
                  v-bind="current(link.href)"
                  >{{ link.label }}</Link
                >
              </li>
            </ul>
          </nav>
          <div class="mid:gap-6.5 -mr-0.5 ml-auto flex shrink-0 gap-1">
            <Button
              v-if="hasSearch"
              :ref="panel.button('search')"
              variant="ghost"
              :class="TOOL"
              :aria-expanded="open === 'search'"
              :aria-controls="open === 'search' ? `search-${uid}` : undefined"
              @click="panel.toggle('search')"
            >
              <component
                :is="open === 'search' ? closeIcon : searchIcon"
                class="size-5"
                stroke-width="2"
                aria-hidden="true"
              />
              <span class="mid:not-sr-only sr-only">{{
                open === 'search' ? t('nav.closeSearch') : t('nav.search')
              }}</span>
            </Button>
            <Button
              :ref="panel.button('menu')"
              variant="ghost"
              :class="TOOL"
              :aria-expanded="open === 'menu'"
              :aria-controls="open === 'menu' ? `menu-${uid}` : undefined"
              @click="panel.toggle('menu')"
            >
              <component
                :is="open === 'menu' ? closeIcon : menuIcon"
                class="size-5"
                stroke-width="2"
                aria-hidden="true"
              />
              <span class="menu-word">{{ open === 'menu' ? t('nav.close') : t('nav.menu') }}</span>
            </Button>
          </div>
        </div>
      </div>

      <div
        v-if="open"
        :id="`${open}-${uid}`"
        class="bg-background absolute inset-x-0 top-full z-2 overflow-y-auto overscroll-contain"
        :style="{ maxHeight: room }"
      >
        <MenuPanel v-if="open === 'menu'" :data="data" @leave="panel.close(false)" />
        <SearchPanel v-else :search-path="pages.search.value!" @leave="panel.close(false)" />
      </div>
      <div
        v-if="open"
        class="bg-overlay fixed inset-0 z-1"
        aria-hidden="true"
        @click="panel.close()"
      />
    </header>
  </div>
</template>
