<script setup lang="ts">
/** The same menu on a phone: it fills the screen, and a category opens what is under it. */
import { AccordionItem, Drawer, Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import type { MenuItem } from './menu';

defineProps<{ items: MenuItem[]; more: ThemeLink[] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();

const PICTURE = 'bg-surface flex size-15 shrink-0 items-center justify-center rounded-md p-2';
const LINE = 'underline-hover flex min-h-11 items-center';
/** Also where the link leads to the page one is on, or only to another filter or part of it. */
function onPress(event: MouseEvent): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.target instanceof Element && event.target.closest('a')) open.value = false;
}
</script>

<template>
  <Drawer
    class="menu-still"
    v-model="open"
    side="right"
    width="100vw"
    :title="t('nav.products')"
    :classes="{ panel: 'rounded-none!', header: 'border-b-0 pl-4 pr-3', body: 'px-4 pt-0' }"
  >
    <nav @click="onPress" :aria-label="t('nav.categories')">
      <ul>
        <li
          v-for="(item, nth) in items"
          :key="nth"
          class="border-border relative border-t first:border-t-0"
        >
          <span :class="PICTURE" class="pointer-events-none absolute top-2 left-0">
            <img v-if="item.picture" :src="item.picture" alt="" class="size-full object-contain" />
          </span>
          <AccordionItem
            v-if="item.links.length > 0"
            :title="item.link.label"
            class="border-0"
            :classes="{
              summary: 'min-h-19 items-center py-0 pl-[76px]',
              title: 'font-heading text-[1.375rem] leading-[1.2] font-bold',
              chevron: 'size-6',
              panel: 'pb-3.5 pl-[76px]',
            }"
          >
            <ul>
              <li>
                <Link :href="item.link.href" :as="item.link.as" :class="LINE" class="font-bold">{{
                  item.allLabel
                }}</Link>
              </li>
              <li v-for="(link, nth) in item.links" :key="nth">
                <Link :href="link.href" :as="link.as" :class="LINE">{{ link.label }}</Link>
              </li>
            </ul>
          </AccordionItem>
          <Link
            v-else
            :href="item.link.href"
            :as="item.link.as"
            class="underline-hover font-heading flex min-h-19 items-center pl-[76px] text-[1.375rem] leading-[1.2] font-bold"
            >{{ item.link.label }}</Link
          >
        </li>
      </ul>
      <ul
        v-if="more.length > 0"
        class="flex flex-wrap gap-x-9 gap-y-3"
        :class="items.length > 0 && 'border-border border-t pt-5'"
      >
        <li v-for="(link, nth) in more" :key="nth">
          <Link :href="link.href" :as="link.as" :class="LINE" class="font-bold">{{
            link.label
          }}</Link>
        </li>
      </ul>
    </nav>
  </Drawer>
</template>
