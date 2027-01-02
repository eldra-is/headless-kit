<script setup lang="ts">
/** The same menu as a side menu, for a shop with many departments: they stand in one column from the left
 *  edge of the window, and what is under the one that is pressed opens in a column beside it. */
import { computed, ref, watch } from 'vue';
import { Drawer, Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import { useStorefront } from '../../../app/composables/useStorefront';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import { DRAWER_LOOK } from '../../../app/drawerLook';
import type { MenuDepartment } from './departments';

/** More than this many stand in two columns. */
const ONE_COLUMN = 9;

const props = defineProps<{ items: MenuDepartment[]; more: ThemeLink[] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const { route } = useStorefront();

const shown = ref<number | null>(null);
const isOpen = computed(() => shown.value !== null);
/** The one the visitor is in is open from the start. */
function current(): number | null {
  const path = `${(route.path ?? '').replace(/\/$/, '')}/`;
  const at = props.items.findIndex(
    ({ link, links }) => links.length > 0 && link.href !== '/' && path.startsWith(`${link.href}/`)
  );
  return at === -1 ? null : at;
}
watch(open, (isNow) => {
  if (isNow) shown.value = current();
});

const ROW =
  'side-row eldra-focus flex min-h-14 w-full cursor-pointer items-center gap-3.5 rounded-md px-3 py-1.5 text-left text-lg leading-tight font-semibold no-underline';
const LINE = 'soft-line flex min-h-11 items-center';
/** Also where the link leads to the page one is on, or only to another filter or part of it. */
function onPress(event: MouseEvent): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.target instanceof Element && event.target.closest('a')) open.value = false;
}
</script>

<template>
  <Drawer
    v-model="open"
    class="side-menu"
    side="left"
    :width="isOpen ? '54rem' : '24rem'"
    :title="t('nav.products')"
    :classes="{
      ...DRAWER_LOOK,
      panel: 'border-0',
      title: 'text-[1.75rem] font-extrabold',
      body: 'relative flex overflow-hidden p-0',
    }"
  >
    <nav
      @click="onPress"
      :aria-label="t('nav.departments')"
      class="flex w-[min(24rem,46vw)] shrink-0 flex-col overflow-y-auto overscroll-contain px-5 pb-6"
    >
      <ul>
        <li v-for="(item, at) in items" :key="at">
          <component
            :is="item.links.length > 0 ? 'button' : (item.link.as ?? 'a')"
            v-bind="
              item.links.length > 0
                ? { type: 'button', 'aria-expanded': shown === at ? 'true' : 'false' }
                : item.link.as
                  ? { to: item.link.href }
                  : { href: item.link.href }
            "
            :class="ROW"
            @click="item.links.length > 0 && (shown = shown === at ? null : at)"
          >
            <span class="side-picture relative size-11 shrink-0 overflow-hidden rounded-md">
              <img
                v-if="item.picture"
                :src="item.picture"
                alt=""
                class="size-full"
                :class="item.pegboard ? 'object-contain p-1' : 'object-cover'"
              />
            </span>
            <span class="min-w-0 grow">{{ item.link.label }}</span>
            <EldraIcon
              v-if="item.links.length > 0"
              name="chevron-right"
              size="sm"
              class="side-arrow"
            />
          </component>
          <!-- Beside the list and right after its button, for the eye and for Tab. -->
          <div
            v-if="shown === at"
            class="border-border absolute inset-y-0 left-[min(24rem,46vw)] w-[min(30rem,54vw)] overflow-y-auto overscroll-contain border-l px-10 pb-8"
          >
            <div class="side-under">
              <p class="font-heading mb-3 text-[1.75rem] leading-tight font-bold">
                {{ item.link.label }}
              </p>
              <Link :href="item.link.href" :as="item.link.as" :class="LINE" class="font-bold">{{
                t('nav.all', { department: item.link.label })
              }}</Link>
              <ul :class="item.links.length > ONE_COLUMN && 'columns-2 gap-x-8'">
                <li v-for="(link, nth) in item.links" :key="nth" class="break-inside-avoid">
                  <Link :href="link.href" :as="link.as" :class="LINE">{{ link.label }}</Link>
                </li>
              </ul>
            </div>
          </div>
        </li>
      </ul>
      <ul
        v-if="more.length > 0"
        class="px-3"
        :class="items.length > 0 && 'border-border mt-4 border-t pt-3'"
      >
        <li v-for="(link, nth) in more" :key="nth">
          <Link :href="link.href" :as="link.as" :class="LINE">{{ link.label }}</Link>
        </li>
      </ul>
    </nav>
  </Drawer>
</template>
