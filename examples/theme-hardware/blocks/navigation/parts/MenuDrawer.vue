<script setup lang="ts">
/** The same menu on a small screen: a drawer over the whole page, where a department opens its own list. */
import { computed, nextTick, ref, watch } from 'vue';
import { Button, Drawer, Link } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import PegPicture from '../../../app/components/PegPicture.vue';
import { DRAWER_LOOK } from '../../../app/drawerLook';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import { languageName } from '../../../app/utils/languageName';
import type { MenuDepartment } from './departments';

const props = defineProps<{
  departments: MenuDepartment[];
  more: ThemeLink[];
  account: boolean;
  wishlist: boolean;
}>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const locales = useEldraLocale();

const inside = ref<number | null>(null);
const department = computed(() =>
  inside.value === null ? null : (props.departments[inside.value] ?? null)
);
const body = ref<HTMLElement | null>(null);
async function show(index: number | null): Promise<void> {
  const from = inside.value;
  inside.value = index;
  await nextTick();
  const rows = body.value?.querySelectorAll<HTMLElement>('button');
  rows?.[index === null ? rowOf(from) : 0]?.focus();
}
/** Which of the buttons on the first level belongs to a department: only those with a second level are. */
function rowOf(index: number | null): number {
  return props.departments.slice(0, index ?? 0).filter(({ links }) => links.length > 0).length;
}
watch(open, (isOpen) => {
  if (isOpen) inside.value = null;
});

const otherLocales = computed(() => locales.supported.filter((tag) => tag !== locales.active));
const ROW = 'flex min-h-22 w-full items-center gap-4 text-xl font-bold';
const LINE = 'flex min-h-12 w-full items-center font-semibold soft-line';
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
    side="left"
    :title="department ? department.link.label : t('nav.products')"
    :classes="{
      ...DRAWER_LOOK,
      panel: 'border-0 max-sm:[--eldra-drawer-gutter:1rem]',
      title: 'text-[2rem] font-extrabold',
    }"
  >
    <nav @click="onPress" ref="body" :aria-label="t('nav.menu')">
      <template v-if="department">
        <Button
          type="button"
          variant="link"
          class="min-h-12"
          :label="t('nav.back')"
          @click="show(null)"
        >
          <template #leadingIcon><EldraIcon name="arrow-left" size="md" /></template>
          {{ t('nav.back') }}
        </Button>
        <ul class="mt-2 text-lg">
          <li>
            <Link :href="department.link.href" :as="department.link.as" :class="LINE">{{
              t('nav.all', { department: department.link.label })
            }}</Link>
          </li>
          <li v-for="(link, nth) in department.links" :key="nth">
            <Link :href="link.href" :as="link.as" :class="LINE" class="font-normal">{{
              link.label
            }}</Link>
          </li>
        </ul>
      </template>
      <template v-else>
        <ul>
          <li v-for="(one, index) in departments" :key="index">
            <component
              :is="one.links.length > 0 ? 'button' : (one.link.as ?? 'a')"
              v-bind="
                one.links.length > 0
                  ? { type: 'button' }
                  : one.link.as
                    ? { to: one.link.href }
                    : { href: one.link.href }
              "
              class="eldra-focus cursor-pointer rounded-md text-left"
              :class="ROW"
              @click="one.links.length > 0 && show(index)"
            >
              <span class="relative size-18 shrink-0 overflow-hidden rounded-md">
                <PegPicture v-if="one.pegboard || !one.picture" :src="one.picture" size="row" />
                <img v-else :src="one.picture" alt="" class="size-full object-cover" />
              </span>
              <span class="grow">{{ one.link.label }}</span>
              <EldraIcon name="chevron-right" size="md" />
            </component>
          </li>
        </ul>
        <ul :class="departments.length > 0 && 'border-border mt-3 border-t pt-2'">
          <li v-for="(link, nth) in more" :key="nth">
            <Link :href="link.href" :as="link.as" :class="LINE">{{ link.label }}</Link>
          </li>
          <li v-if="account">
            <Link href="/account" :as="EldraRouterLink" :class="LINE">{{
              t('pages.account')
            }}</Link>
          </li>
          <li v-if="wishlist">
            <Link href="/wishlist" :as="EldraRouterLink" :class="LINE">{{
              t('pages.wishlist')
            }}</Link>
          </li>
          <li v-for="tag in otherLocales" :key="tag">
            <Link :href="locales.switchPath(tag)" :lang="tag" :hreflang="tag" :class="LINE">{{
              languageName(locales.name(tag), tag)
            }}</Link>
          </li>
        </ul>
      </template>
    </nav>
  </Drawer>
</template>
