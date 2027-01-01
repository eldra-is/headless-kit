<script setup lang="ts">
/** Three pictures that lead somewhere: one large, two beside it. Without pictures they are flat colours. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useThemeLinks } from '../../app/composables/useThemeLinks';

const COUNT = 3;
const GROUNDS = ['bg-surface', 'bg-primary', 'bg-text'];

const props = defineProps<{ entry: EldraBlockEntry<'picture-tiles'> }>();
const { data } = useBlockData(props, 'picture-tiles');
const { t } = useI18n();
const editing = useEditing();
const { themeLink } = useThemeLinks();

const tiles = computed(() =>
  (data.value.items ?? []).slice(0, COUNT).flatMap((item) => {
    const link = themeLink(item.link, item.label);
    return link === null || link.label === '' ? [] : [{ link, picture: item.picture }];
  })
);
</script>

<template>
  <Section v-if="tiles.length > 0" as="section" :aria-label="t('pictures.label')">
    <Container width="wide">
      <ul
        class="pictures mid:gap-4 grid grid-cols-1 gap-2.5"
        :class="
          tiles.length === COUNT
            ? 'mid:grid-cols-[1.62fr_1fr] mid:grid-rows-[272px_272px]'
            : 'mid:auto-cols-fr mid:grid-flow-col'
        "
      >
        <li
          v-for="({ link, picture }, index) in tiles"
          :key="index"
          class="mid:h-auto mid:min-h-[272px]"
          :class="
            index === 0 ? ['h-[280px]', tiles.length === COUNT && 'mid:row-span-2'] : 'h-[212px]'
          "
        >
          <Link
            :href="link.href"
            :as="link.as"
            class="underline-hover relative block h-full overflow-hidden rounded-lg"
            :class="[GROUNDS[index], !picture?.url && 'without-picture']"
            :classes="{ label: 'block h-full' }"
          >
            <UiImage
              v-if="picture?.url"
              :src="picture.url"
              alt=""
              :framing="picture.framing"
              fill
              :sizes="
                index === 0 ? '(min-width: 1280px) 742px, 100vw' : '(min-width: 640px) 458px, 100vw'
              "
            />
            <span
              class="picture-name bg-background text-text font-heading absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full font-bold"
              :class="
                index === 0
                  ? 'mid:bottom-6 mid:left-6 mid:px-[30px] mid:py-[17px] mid:text-[1.75rem] px-[22px] py-3.5 text-[1.375rem] leading-[1.1]'
                  : 'px-[22px] py-[13px] text-xl leading-[1.1]'
              "
              >{{ link.label }}</span
            >
          </Link>
        </li>
      </ul>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('pictures.hintLabel')"
    :help="t('pictures.hintHelp')"
  />
</template>
