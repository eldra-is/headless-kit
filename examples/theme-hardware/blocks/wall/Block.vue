<script setup lang="ts">
/**
 * The theme's front page: a sign with the shop's words, and its products on a wall of tools. When every
 * product has a cut-out picture they hang straight on the board; when one lacks it, all of them are white
 * cards with the photo from the shop; without products the wall has the outlines of tools.
 */
import { computed } from 'vue';
import { Button, Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { stripStega } from '@eldrajs/theme-core/stega';
import { useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ToolShape from '../../app/components/ToolShape.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import type { ToolShapeName } from '../../app/toolShapes';
import { authorText } from '../../app/utils/authorText';
import { productSlugOf } from '../../app/utils/productSlug';
import { arrange } from './arrange';
import WallPrice from './parts/WallPrice.vue';

const MAX_ITEMS = 8;
const SHAPES: Array<{ name: ToolShapeName; long: boolean }> = [
  { name: 'mallet', long: true },
  { name: 'pliers', long: false },
  { name: 'tape', long: false },
  { name: 'level', long: true },
  { name: 'waterpump', long: false },
  { name: 'adjustable', long: false },
  { name: 'screwdriver', long: true },
];

const props = defineProps<{ entry: EldraBlockEntry<'wall'> }>();
const { data } = useBlockData(props, 'wall');
const { t } = useI18n();
const editing = useEditing();
const headingId = `wall-${useUiId()}`;
const { catalog } = useStorefront();
const resolveLink = useEldraLink();
const { themeLink } = useThemeLinks();

const button = computed(() => themeLink(data.value.buttonLink));
const wanted = computed(() =>
  (data.value.items ?? []).slice(0, MAX_ITEMS).flatMap((item) => {
    const slug = productSlugOf(resolveLink(item.product));
    return slug === null ? [] : [{ slug, picture: item.picture?.url, long: item.long === true }];
  })
);
const result = catalog.byHandles(computed(() => wanted.value.map(({ slug }) => slug)));
const { any: revalidating } = useRevalidating({ keys: () => result.revalidating.value });
const entries = useProductTiles(
  () => result.data.value,
  () => revalidating.value
);
const items = computed(() =>
  wanted.value.flatMap(({ slug, picture, long }) => {
    const entry = entries.value.find(({ item }) => item.handle === slug);
    return entry === undefined ? [] : [{ entry, picture, long }];
  })
);
const mode = computed(() => {
  if (items.value.length === 0) return 'empty';
  return items.value.every(({ picture }) => picture) ? 'free' : 'cards';
});

/** The sign's words are as large as its longest one lets them be, so that none is broken in two. */
const heading = computed(() => data.value.heading || t('wall.heading'));
const letters = computed(() =>
  Math.max(
    ...stripStega(heading.value)
      .trim()
      .split(/\s+/)
      .map(({ length }) => length)
  )
);

const arrangement = computed(() =>
  arrange((mode.value === 'free' ? items.value : SHAPES).map(({ long }) => long))
);
const boardStyle = computed(() => ({
  '--wall-columns': arrangement.value.columns,
  '--wall-phone-columns': arrangement.value.phoneColumns,
}));
const areaOf = (index: number) => ({ '--wall-area': arrangement.value.phoneAreas[index] });
</script>

<template>
  <Section
    spacing="none"
    as="section"
    :labelled-by="headingId"
    class="pt-0 pb-[var(--eldra-section-md)]"
  >
    <Container width="wide">
      <EditorPlaceholder
        v-if="editing && mode === 'empty'"
        class="mb-4"
        :label="t('wall.hintLabel')"
        :help="t('wall.hintHelp')"
      />
      <div class="wall grid grid-cols-1 gap-2 @[68.75rem]:grid-cols-[336px_minmax(0,1fr)]">
        <div
          class="wall-words bg-signal text-signal-contrast mid:px-8 mid:pt-9 mid:pb-8 flex flex-col items-start justify-between gap-8 rounded-lg px-6 pt-7 pb-6"
        >
          <div class="[container-type:inline-size] w-full">
            <h1
              :id="headingId"
              :style="{ '--letters': letters }"
              class="sign wide:[--sign:5.5rem] tiny:[--sign:2.75rem] leading-[0.94] font-extrabold tracking-[-0.02em] break-words [--sign:4rem]"
            >
              {{ heading }}
            </h1>
          </div>
          <Button
            v-if="button"
            variant="primary"
            size="lg"
            :href="button.href"
            :as="button.as"
            class="word-button px-[26px] font-bold [--word-button:var(--eldra-control-height-lg)]"
            >{{ data.buttonLabel || t('wall.button') }}</Button
          >
        </div>

        <ul
          v-if="mode === 'free'"
          class="board"
          :style="boardStyle"
          :aria-label="t('wall.products')"
        >
          <li
            v-for="({ entry, picture, long }, index) in items"
            :key="entry.item.handle"
            :class="long && 'long'"
            :style="areaOf(index)"
          >
            <component
              :is="entry.internal ? EldraRouterLink : 'a'"
              v-bind="entry.internal ? { to: entry.product.url } : { href: entry.product.url }"
              class="eldra-focus group flex w-full flex-col items-center justify-end gap-3 rounded-md"
            >
              <span class="hang"><img :src="picture" alt="" class="hung" /></span>
              <div
                class="wall-name bg-background mid:px-3 mid:pt-[7px] mid:pb-2 max-w-full rounded-[10px] px-[7px] py-1.5 text-center leading-[1.2]"
              >
                <span
                  class="mid:text-[0.9375rem] mid:tracking-normal block text-sm font-medium tracking-[-0.01em] decoration-2 underline-offset-4 group-hover:underline"
                  >{{ entry.product.title }}</span
                >
                <WallPrice :entry="entry" />
              </div>
            </component>
          </li>
        </ul>

        <ul v-else-if="mode === 'cards'" class="cards pegboard" :aria-label="t('wall.products')">
          <li v-for="{ entry } in items" :key="entry.item.handle" class="flex">
            <component
              :is="entry.internal ? EldraRouterLink : 'a'"
              v-bind="entry.internal ? { to: entry.product.url } : { href: entry.product.url }"
              class="card hung eldra-focus group"
            >
              <span class="mid:min-h-[150px] relative block min-h-[120px] flex-1">
                <img
                  v-if="entry.product.featuredImage"
                  :src="entry.product.featuredImage.src"
                  alt=""
                  class="absolute inset-0 size-full object-contain"
                />
              </span>
              <span
                class="block px-4 pt-3 leading-tight font-medium decoration-2 underline-offset-4 group-hover:underline"
                >{{ entry.product.title }}</span
              >
              <WallPrice :entry="entry" card class="px-4" />
            </component>
          </li>
        </ul>

        <ul v-else class="board" :style="boardStyle" aria-hidden="true">
          <li
            v-for="({ name, long }, index) in SHAPES"
            :key="name"
            :class="long && 'long'"
            :style="areaOf(index)"
          >
            <span class="hang"><ToolShape :name="name" /></span>
          </li>
        </ul>
      </div>
    </Container>
  </Section>
</template>

<style scoped>
@reference '../../app/assets/main.css';

.sign {
  /* In a long word a letter is half as wide as it is tall. */
  font-size: clamp(2rem, 100cqi / (var(--letters) * 0.5), var(--sign));
}
.board {
  @apply pegboard rounded-lg;
  --peg-step: 24px;
  display: grid;
  grid-template-columns: var(--wall-phone-columns);
  grid-auto-rows: minmax(0, 1fr);
  gap: 12px 4px;
  padding: 24px 10px 20px;
}
.board > li {
  display: flex;
  min-width: 0;
  grid-area: var(--wall-area);
}
.hang {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 0;
}
/* A short tool is as wide as its place lets it be, a long one as tall as it is drawn. */
.hang > * {
  width: min(100%, 104px);
  height: auto;
  max-height: 120px;
  object-fit: contain;
}
.long .hang > * {
  width: auto;
  height: 290px;
  max-height: none;
}
.cards {
  @apply rounded-lg;
  --peg-step: 24px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px 10px;
  padding: 36px 12px 20px;
}
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  padding: 36px 0 16px;
  border-radius: 14px;
  background: var(--color-background);
}
/* The hole in the card and the hook it hangs on. */
.card::before {
  content: '';
  position: absolute;
  top: 10px;
  left: calc(50% - 8px);
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--color-peg);
  border-radius: 50%;
  background: var(--color-surface-strong);
}
.card::after {
  content: '';
  position: absolute;
  top: -12px;
  left: calc(50% - 4px);
  width: 8px;
  height: 31px;
  border-radius: 4px;
  background: var(--color-border-strong);
}

@media (width <= 360px) {
  .board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: auto;
  }
  .board > li {
    grid-area: auto;
  }
  .board > li:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (width > 50rem) {
  .board {
    --peg-step: 32px;
    grid-template-columns: var(--wall-columns);
    grid-template-rows: repeat(2, minmax(0, 1fr));
    grid-auto-rows: auto;
    grid-auto-flow: column dense;
    gap: 20px 6px;
    min-height: 600px;
    padding: 28px 20px 24px;
  }
  .board > li {
    grid-area: auto;
  }
  .board > .long {
    grid-row: span 2;
  }
  .hang > * {
    width: min(100%, 166px);
    max-height: 210px;
  }
  .long .hang > * {
    height: 484px;
  }
  .cards {
    --peg-step: 32px;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 40px 14px;
    padding: 44px 28px 28px;
  }
}
@media (width > 68.75rem) {
  .board,
  .cards {
    min-height: 700px;
  }
}
</style>
