<script setup lang="ts">
/** The categories under the header, each with its picture and what is under it. */
import { Container, Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import type { MenuItem } from './menu';

defineProps<{ items: MenuItem[]; more: ThemeLink[] }>();
const { t } = useI18n();
</script>

<template>
  <nav
    :aria-label="t('nav.categories')"
    class="bg-background absolute inset-x-0 top-full -mt-1.5 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-b-xl pt-1.5 pb-9"
  >
    <Container width="wide">
      <ul v-if="items.length > 0" class="wide:grid-cols-3 grid grid-cols-2 gap-x-10 gap-y-9">
        <li
          v-for="item in items"
          :key="item.link.href"
          class="grid grid-cols-[124px_minmax(0,1fr)] items-start gap-5"
        >
          <span class="bg-surface flex size-31 items-center justify-center rounded-lg p-4">
            <img v-if="item.picture" :src="item.picture" alt="" class="size-full object-contain" />
          </span>
          <div>
            <h2 class="mt-0.5 mb-1 text-2xl leading-[1.05] font-bold tracking-[-0.015em]">
              <Link :href="item.link.href" :as="item.link.as" class="underline-hover">{{
                item.link.label
              }}</Link>
            </h2>
            <ul>
              <li v-for="link in item.links" :key="link.href">
                <Link
                  :href="link.href"
                  :as="link.as"
                  class="underline-hover inline-flex min-h-8 items-center"
                  >{{ link.label }}</Link
                >
              </li>
            </ul>
          </div>
        </li>
      </ul>
      <ul
        v-if="more.length > 0"
        class="flex flex-wrap gap-x-9 gap-y-3"
        :class="items.length > 0 && 'border-border mt-8 border-t pt-5'"
      >
        <li v-for="link in more" :key="link.href">
          <Link
            :href="link.href"
            :as="link.as"
            class="underline-hover inline-flex min-h-9 items-center font-bold"
            >{{ link.label }}</Link
          >
        </li>
      </ul>
    </Container>
  </nav>
</template>
