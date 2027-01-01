<script setup lang="ts">
/** The departments on wine red, from the top of the window; on a phone they fill the screen. */
import { computed } from 'vue';
import { Button, Dialog, Link } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import UiImageSlot from '../../../app/components/UiImageSlot.vue';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import { languageName } from '../../../app/utils/languageName';
import { opensMenu, type Department } from './menu';

const props = defineProps<{ departments: Department[]; more: ThemeLink[]; name?: string }>();
const open = defineModel<boolean>({ required: true });
const shown = defineModel<number>('shown', { required: true });
const { t } = useI18n();
const locales = useEldraLocale();
const otherLocales = computed(() => locales.supported.filter((tag) => tag !== locales.active));
const department = computed(() => props.departments[shown.value] ?? props.departments[0]);

const WORD =
  'h-auto min-h-11 border-0 px-0 font-normal text-inherit bg-transparent! hover:underlined aria-pressed:underlined';
const SMALL = 'underline-hover inline-flex min-h-11 items-center';
</script>

<template>
  <Dialog
    v-model="open"
    :aria-label="t('nav.menu')"
    :close-button="false"
    class="top-sheet"
    :classes="{ panel: 'panel', body: 'flex flex-col p-0' }"
  >
    <div data-section="accent" class="flex grow flex-col">
      <div
        class="mid:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] mid:px-[var(--gut)] mid:py-3.5 grid grid-cols-[minmax(0,1fr)_auto] items-center py-1.5 pr-1 pl-4"
      >
        <div
          role="group"
          :aria-label="t('nav.departments')"
          class="max-mid:order-3 max-mid:col-span-2 max-mid:gap-x-5 max-mid:pt-4 flex flex-wrap gap-x-7"
        >
          <template v-for="(one, index) in departments" :key="one.link.href">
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
          class="size-11 justify-self-end"
          @click="open = false"
        >
          <template #leadingIcon><EldraIcon name="x" size="lg" /></template>
        </Button>
      </div>
      <div
        v-if="department && opensMenu(department)"
        class="menu-open mid:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] mid:gap-8 mid:pt-6 grid gap-6 pt-2"
      >
        <nav :aria-label="department.link.label" class="pl-[var(--gut)]">
          <ul>
            <li v-for="link in department.links" :key="link.href + link.label">
              <Link
                :href="link.href"
                :as="link.as"
                class="menu-link mid:text-4xl inline-flex min-h-13 items-center text-[2.5rem] leading-[1.1] tracking-[-0.035em] no-underline hover:underline hover:decoration-[1.5px] hover:underline-offset-[0.15em]"
                >{{ link.label }}</Link
              >
            </li>
          </ul>
        </nav>
        <ul
          v-if="department.pictures.length > 0"
          class="menu-photos grid auto-cols-fr grid-flow-col gap-[var(--seam)]"
        >
          <li v-for="(tile, index) in department.pictures" :key="index">
            <Link
              :href="tile.link.href"
              :as="tile.link.as"
              class="photo-link grows mid:h-108 group relative block h-52 overflow-hidden no-underline"
              :classes="{ label: 'photo-with-word block h-full tint-46' }"
            >
              <UiImageSlot
                :picture="tile.picture"
                :index="index"
                :share="department.pictures.length"
                tone="ink"
                word-class="top-0 bottom-12"
                sizes="(min-width: 801px) 30vw, 50vw"
              />
              <span
                class="photo-word text-background absolute bottom-4 left-4 z-[1] text-[1.75rem] leading-none tracking-[-0.025em] group-hover:underline group-hover:underline-offset-[0.2em]"
                >{{ tile.link.label }}</span
              >
            </Link>
          </li>
        </ul>
      </div>
      <ul class="mt-auto flex flex-wrap gap-x-7 px-[var(--gut)] py-3">
        <li v-for="link in more" :key="link.href">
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
