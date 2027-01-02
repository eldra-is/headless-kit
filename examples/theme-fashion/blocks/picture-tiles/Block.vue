<script setup lang="ts">
/** Two or three pictures from edge to edge that lead somewhere, each with its name on it or under it. */
import { computed } from 'vue';
import { EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { longWord } from '../../app/utils/longWord';

const MAX = 3;

const props = defineProps<{ entry: EldraBlockEntry<'picture-tiles'> }>();
const { data } = useBlockData(props, 'picture-tiles');
const { t } = useI18n();
const editing = useEditing();
const { themeLink } = useThemeLinks();
const headingId = `pictures-${useUiId()}`;

const tiles = computed(() =>
  (data.value.tiles ?? []).slice(0, MAX).flatMap((tile) => {
    const link = themeLink(tile.link, tile.label);
    return link === null || link.label === '' ? [] : [{ link, picture: tile.picture }];
  })
);
const isOn = computed(() => data.value.labels !== 'below');
const isThree = computed(() => tiles.value.length === MAX);
</script>

<template>
  <Section
    v-if="tiles.length > 0"
    :as="data.heading ? 'section' : 'div'"
    spacing="none"
    :labelled-by="data.heading ? headingId : undefined"
    :class="data.heading || !isOn ? 'part' : 'picture-part'"
  >
    <h2
      v-if="data.heading"
      :id="headingId"
      class="text-h2 word-room px-[var(--gut)] pb-5"
      :style="longWord(data.heading)"
    >
      <span>{{ data.heading }}</span>
    </h2>
    <ul
      class="tiles mid:auto-cols-fr mid:grid-flow-col grid gap-[var(--seam)]"
      :class="[
        isOn ? 'tiles-on' : 'max-mid:grid-cols-2 tiny:grid-cols-1',
        (data.heading || !isOn) && 'mx-[var(--edge)]',
      ]"
    >
      <li
        v-for="({ link, picture }, index) in tiles"
        :key="index"
        :class="!isOn && isThree && index === 0 && 'max-mid:col-span-2 tiny:col-span-1'"
      >
        <Link
          :href="link.href"
          :as="link.as"
          :underline="false"
          class="group grows block no-underline"
          :classes="{ label: 'block' }"
        >
          <span
            class="relative block overflow-hidden"
            :class="[
              isOn && !isThree
                ? 'h-[var(--photo-tall)]'
                : isOn || (isThree && index === 0)
                  ? 'h-[var(--photo-low-first)]'
                  : 'h-[var(--photo-low)]',
              isOn && 'photo-with-word',
              isOn && picture?.url && 'tint-46',
            ]"
          >
            <UiImageSlot
              :picture="picture"
              :index="index"
              :share="tiles.length"
              :tone="isOn ? 'ink' : 'surface'"
              :word-class="isOn ? 'top-0 bottom-26' : 'inset-y-0'"
              :sizes="`(min-width: 801px) ${Math.round(100 / tiles.length)}vw, 100vw`"
            />
            <span
              v-if="isOn"
              class="photo-word word-room text-panel text-primary-contrast group-hover:underlined absolute right-[var(--margin)] bottom-6 left-[var(--margin)] z-[1] group-hover:decoration-2 group-hover:underline-offset-[0.15em]"
              :style="longWord(link.label)"
              ><span>{{ link.label }}</span></span
            >
          </span>
          <span
            v-if="!isOn"
            class="word-room group-hover:underlined block px-[var(--under)] pt-3.5 font-medium"
            :class="isThree && index === 0 && 'max-mid:pb-4'"
            :style="longWord(link.label)"
            ><span>{{ link.label }}</span></span
          >
        </Link>
      </li>
    </ul>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('pictures.hintLabel')"
    :help="t('pictures.hintHelp')"
  />
</template>
