<script setup lang="ts">
/** The departments under the header on a wide screen, each with its picture and what is under it. */
import { Container, Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import PegPicture from '../../../app/components/PegPicture.vue';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import type { MenuDepartment } from './departments';

defineProps<{ departments: MenuDepartment[]; more: ThemeLink[] }>();
const { t } = useI18n();
const UNDERLINE = 'no-underline hover:underline hover:decoration-2 hover:underline-offset-4';
</script>

<template>
  <div class="bg-background absolute inset-x-0 top-full rounded-b-lg pt-3 pb-11">
    <Container width="wide">
      <nav :aria-label="t('nav.departments')">
        <ul
          v-if="departments.length > 0"
          class="grid gap-2"
          :style="{
            gridTemplateColumns: `repeat(${Math.max(departments.length, 3)}, minmax(0, 1fr))`,
          }"
        >
          <li v-for="({ link, picture, pegboard, links }, nth) in departments" :key="nth">
            <component
              :is="link.as ?? 'a'"
              v-bind="link.as ? { to: link.href } : { href: link.href }"
              tabindex="-1"
              aria-hidden="true"
              class="relative block h-[170px] overflow-hidden rounded-lg"
            >
              <PegPicture v-if="pegboard || !picture" :src="picture" size="menu" />
              <img v-else :src="picture" alt="" class="size-full object-cover" />
            </component>
            <h2 class="mt-4 mb-1 ml-1 text-[1.375rem] leading-[1.05] font-bold">
              <Link :href="link.href" :as="link.as" :class="UNDERLINE">{{ link.label }}</Link>
            </h2>
            <ul>
              <li v-for="(child, nth) in links" :key="nth">
                <Link
                  :href="child.href"
                  :as="child.as"
                  :class="UNDERLINE"
                  class="flex min-h-9 items-center pl-1"
                  >{{ child.label }}</Link
                >
              </li>
            </ul>
          </li>
        </ul>
        <ul
          v-if="more.length > 0"
          class="flex flex-wrap gap-x-8 font-semibold"
          :class="departments.length > 0 && 'border-border mt-7 border-t pt-3'"
        >
          <li v-for="(link, nth) in more" :key="nth">
            <Link
              :href="link.href"
              :as="link.as"
              :class="UNDERLINE"
              class="inline-flex min-h-11 items-center gap-2"
              :classes="{ label: 'inline-flex items-center gap-2' }"
              >{{ link.label }}<EldraIcon name="arrow-right" size="lg"
            /></Link>
          </li>
        </ul>
      </nav>
    </Container>
  </div>
</template>
