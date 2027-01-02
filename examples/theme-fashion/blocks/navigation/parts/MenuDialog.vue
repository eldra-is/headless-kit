<script setup lang="ts">
/** The departments, each on its own colour, from the top of the window; on a phone they fill the screen. */
import { computed, ref } from 'vue';
import { Button, Dialog, Link } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import UiImageSlot from '../../../app/components/UiImageSlot.vue';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import { languageName } from '../../../app/utils/languageName';
import { opensMenu, type Department } from './menu';
import { useMenuWave } from './wave';

const props = defineProps<{ departments: Department[]; more: ThemeLink[]; name?: string }>();
const open = defineModel<boolean>({ required: true });
const shown = defineModel<number>('shown', { required: true });
const { t } = useI18n();
const locales = useEldraLocale();
const otherLocales = computed(() => locales.supported.filter((tag) => tag !== locales.active));
const department = computed(() => props.departments[shown.value] ?? props.departments[0]);

const sheets = ref<HTMLElement[]>([]);
const foam = ref<HTMLElement | null>(null);
const { stack } = useMenuWave({
  open,
  shown,
  sheet: (index) => sheets.value.find((one) => one.dataset.at === String(index)),
  foam,
});
/** All are in the page while the menu is open, so the pictures of the next one are there when it comes. */
const menus = computed(() =>
  props.departments.flatMap((one, index) => (opensMenu(one) ? [{ one, index }] : []))
);

const WORD =
  'h-auto min-h-11 border-0 px-0 text-base font-semibold text-inherit bg-transparent! underline-hover';
const SMALL = 'underline-hover inline-flex min-h-11 items-center text-base';
</script>

<template>
  <Dialog
    v-model="open"
    :aria-label="t('nav.menu')"
    :close-button="false"
    class="top-sheet"
    :classes="{ panel: 'panel', body: 'flex flex-col p-0' }"
  >
    <div data-section="accent" :data-ground="department?.ground" class="menu-stack">
      <div
        class="menu-over mid:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] mid:min-h-22 mid:py-3 row-start-1 grid min-h-18 grid-cols-[minmax(0,1fr)_auto] items-center px-[var(--gut)] py-2"
      >
        <div
          role="group"
          :aria-label="t('nav.departments')"
          class="max-mid:order-3 max-mid:col-span-2 max-mid:gap-x-5 max-mid:pt-4 flex flex-wrap gap-x-5"
        >
          <template v-for="(one, index) in departments" :key="index">
            <Button
              v-if="opensMenu(one)"
              type="button"
              variant="ghost"
              :pressed="one === department"
              :class="WORD"
              @click="shown = index"
              >{{ one.link.label }}</Button
            >
            <Link v-else :href="one.link.href" :as="one.link.as" :class="SMALL">{{
              one.link.label
            }}</Link>
          </template>
        </div>
        <span aria-hidden="true" class="shop-name flex min-h-11 items-center">{{ name }}</span>
        <Button
          type="button"
          variant="ghost"
          icon-only
          :label="t('nav.closeMenu')"
          class="-mr-4 size-11 justify-self-end"
          @click="open = false"
        >
          <template #leadingIcon><EldraIcon name="x" size="md" /></template>
        </Button>
      </div>
      <div
        v-for="{ one, index: at } in menus"
        :key="at"
        ref="sheets"
        :data-at="at"
        :data-ground="one.ground"
        :inert="one !== department || undefined"
        class="menu-sheet"
        :style="{
          zIndex: stack.indexOf(at) * 2,
          visibility: stack.includes(at) ? undefined : 'hidden',
        }"
      >
        <div
          class="menu-open mid:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] mid:gap-8 mid:pt-6 row-start-2 mx-[var(--beside)] grid content-start gap-6 pt-2"
        >
          <nav :aria-label="one.link.label" class="pl-[var(--margin)]">
            <ul>
              <li v-for="(link, nth) in one.links" :key="nth">
                <Link
                  :href="link.href"
                  :as="link.as"
                  class="menu-link mid:text-4xl swipe-line inline-flex min-h-13 items-center text-[2.5rem] leading-[1.1] tracking-[-0.035em]"
                  >{{ link.label }}</Link
                >
              </li>
            </ul>
          </nav>
          <ul
            v-if="one.pictures.length > 0"
            class="menu-photos grid auto-cols-fr grid-flow-col gap-[var(--seam)]"
          >
            <li v-for="(tile, index) in one.pictures" :key="index">
              <Link
                :href="tile.link.href"
                :as="tile.link.as"
                class="photo-link grows mid:h-108 group relative block h-52 overflow-hidden no-underline"
                :classes="{ label: 'photo-with-word block h-full tint-46' }"
              >
                <UiImageSlot
                  :picture="tile.picture"
                  :index="index"
                  :share="one.pictures.length"
                  tone="ink"
                  word-class="top-0 bottom-12"
                  sizes="(min-width: 801px) 30vw, 50vw"
                />
                <span
                  class="photo-word text-background absolute bottom-5 left-5 z-[1] text-[1.75rem] leading-none tracking-[-0.025em] group-hover:underline group-hover:underline-offset-[0.2em]"
                  >{{ tile.link.label }}</span
                >
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div
        ref="foam"
        aria-hidden="true"
        :data-ground="departments[stack.at(-1)!]?.ground"
        class="menu-foam"
        :style="{ zIndex: stack.length * 2 - 3 }"
        :hidden="stack.length < 2"
      />
      <ul class="menu-over row-start-3 flex flex-wrap gap-x-7 self-end px-[var(--gut)] py-3">
        <li v-for="(link, nth) in more" :key="nth">
          <Link :href="link.href" :as="link.as" :class="SMALL">{{ link.label }}</Link>
        </li>
        <li v-for="tag in otherLocales" :key="tag">
          <Link :href="locales.switchPath(tag)" :lang="tag" :hreflang="tag" :class="SMALL">{{
            languageName(locales.name(tag), tag)
          }}</Link>
        </li>
      </ul>
    </div>
  </Dialog>
</template>
