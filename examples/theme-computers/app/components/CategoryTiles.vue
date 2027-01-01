<script setup lang="ts">
/** Categories side by side: a picture on a tile and a name. Without a picture the name is on the tile. */
import { computed } from 'vue';
import { Link } from '@eldrajs/ui';
import type { ShopCategory } from '../composables/useShopMenu';
import { longWord } from '../utils/longWord';
import UiImage from './ui/UiImage.vue';

const props = defineProps<{ tiles: readonly ShopCategory[] }>();
const letters = computed(
  () => longWord(props.tiles.map(({ link }) => link.label).join(' '))['--letters']
);
</script>

<template>
  <ul
    class="category-tiles mid:gap-4 wide:grid-cols-6 grid gap-x-2.5 gap-y-3"
    :class="[
      letters > 15 ? 'mid:grid-cols-3 grid-cols-2' : 'grid-cols-3',
      letters > 12 && 'names-long',
      letters > 19 ? 'tiny:grid-cols-1' : 'tiny:grid-cols-2',
    ]"
  >
    <li v-for="({ link, picture }, index) in tiles" :key="index" :style="longWord(link.label)">
      <Link
        :href="link.href"
        :as="link.as"
        class="font-heading underline-hover mid:text-[1.1875rem] block rounded-lg text-center text-base leading-[1.2] font-bold"
        :classes="{ label: 'block [overflow-wrap:anywhere]' }"
      >
        <template v-if="picture">
          <span
            class="category-photo bg-surface mid:mb-3 relative mb-2 block aspect-square rounded-lg"
          >
            <UiImage
              :src="picture"
              alt=""
              fill
              sizes="(min-width: 1101px) 190px, 33vw"
              :classes="{ frame: 'bg-transparent', media: 'object-contain p-[12%]' }"
            />
          </span>
          <span class="word-room block min-w-0 grow"
            ><span>{{ link.label }}</span></span
          >
        </template>
        <span
          v-else
          class="category-words word-room bg-surface mid:p-[18px] mid:text-2xl flex aspect-square items-end rounded-lg px-2 py-3 text-left text-sm leading-[1.1]"
          ><span class="w-full">{{ link.label }}</span></span
        >
      </Link>
    </li>
  </ul>
</template>
