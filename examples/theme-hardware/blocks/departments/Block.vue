<script setup lang="ts">
/** Two to six doors into the shop. With pictures they are tall tiles with the name on a white pill; with
 *  none on any of them they are low tiles with the name large. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import PegPicture from '../../app/components/PegPicture.vue';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { longWord } from '../../app/utils/longWord';

const MAX_ITEMS = 6;
const TALL = 'mid:h-[400px]';
const NORMAL = 'mid:h-80';
/** The width of each tile out of twelve, and its height, for every number of tiles. */
const WIDE: Record<number, string[]> = {
  1: [`mid:col-span-12 ${TALL}`],
  2: Array<string>(2).fill(`mid:col-span-6 ${TALL}`),
  3: Array<string>(3).fill(`mid:col-span-4 ${NORMAL}`),
  4: [7, 5, 5, 7].map((span) => `${span === 7 ? 'mid:col-span-7' : 'mid:col-span-5'} ${TALL}`),
  5: [
    `mid:col-span-7 ${TALL}`,
    `mid:col-span-5 ${TALL}`,
    ...Array<string>(3).fill(`mid:col-span-4 ${NORMAL}`),
  ],
  6: Array<string>(6).fill(`mid:col-span-4 ${NORMAL}`),
};

const props = defineProps<{ entry: EldraBlockEntry<'departments'> }>();
const { data, entryId } = useBlockData(props, 'departments');
const { t } = useI18n();
const editing = useEditing();
const headingId = `departments-${useUiId()}`;
const { themeLink } = useThemeLinks();

const more = computed(() => themeLink(data.value.link));
const items = computed(() =>
  (data.value.items ?? []).slice(0, MAX_ITEMS).flatMap((item, index) => {
    const link = themeLink(item.link, item.label);
    return link === null || link.label === '' ? [] : [{ ...item, link, index }];
  })
);
/** A name this long has no room on half a phone. */
const LONG = 19;
const isLong = computed(() =>
  items.value.some(({ link }) => longWord(link.label)['--letters'] > LONG)
);
const pictured = computed(() => items.value.some(({ picture }) => picture));
function tileClass(at: number): string {
  // On a phone the first is as wide as the page and the others two by two, the last one wide if alone.
  const alone = at === 0 || (at === items.value.length - 1 && items.value.length % 2 === 0);
  return [
    alone || isLong.value ? 'col-span-12' : 'col-span-6 tiny:col-span-12',
    at === 0 ? 'h-[230px]' : 'h-[190px]',
    WIDE[items.value.length]![at]!,
  ].join(' ');
}
</script>

<template>
  <Section v-if="items.length > 0" as="section" :labelled-by="headingId">
    <Container width="wide">
      <div class="mb-7 flex flex-wrap items-end justify-between gap-6">
        <h2
          :id="headingId"
          class="text-h2 word-room min-w-0 grow basis-[min(100%,calc(var(--letters)*0.56em))]"
          :style="longWord(data.heading || t('departments.heading'))"
        >
          <span>{{ data.heading || t('departments.heading') }}</span>
        </h2>
        <Link
          v-if="more && more.label"
          :href="more.href"
          :as="more.as"
          class="inline-flex min-h-11 max-w-full items-center font-semibold decoration-current underline-offset-4"
          :classes="{ label: 'inline-flex items-center gap-2' }"
          >{{ more.label }}<EldraIcon name="arrow-right" size="lg"
        /></Link>
      </div>
      <ul v-if="pictured" class="departments grid grid-cols-12 gap-2">
        <li
          v-for="(item, at) in items"
          :key="item.link.href"
          class="@container"
          :class="tileClass(at)"
          :style="longWord(item.link.label)"
        >
          <component
            :is="item.link.as ?? 'a'"
            v-bind="item.link.as ? { to: item.link.href } : { href: item.link.href }"
            class="department eldra-focus group relative block h-full overflow-hidden rounded-lg"
          >
            <PegPicture v-if="item.pegboard || !item.picture" :src="item.picture?.url" />
            <UiImage
              v-else
              :src="item.picture.url"
              alt=""
              :framing="item.picture.framing"
              :entry-id="entryId"
              :field-path="`items.${item.index}.picture`"
              fill
              sizes="(min-width: 801px) 50vw, 100vw"
            />
            <span
              class="department-name bg-background text-text mid:bottom-4 mid:left-4 mid:min-h-12 mid:px-5 mid:text-lg absolute bottom-2 left-2 flex min-h-11 max-w-[calc(100%-1rem)] items-center gap-2.5 rounded-full px-3.5 py-1 leading-tight font-bold"
              ><span
                class="word-fit mid:[--word-line:calc(100cqi-7rem)] min-w-0 break-words decoration-2 underline-offset-4 [--word-line:calc(100cqi-2.75rem)] group-hover:underline"
                >{{ item.link.label }}</span
              ><EldraIcon name="arrow-right" size="lg" class="mid:block hidden"
            /></span>
          </component>
        </li>
      </ul>
      <ul
        v-else
        class="tiny:grid-cols-1 mid:grid-cols-[repeat(var(--tiles),minmax(0,1fr))] grid grid-cols-2 gap-2"
        :style="{ '--tiles': items.length > 4 ? 3 : items.length }"
      >
        <li
          v-for="item in items"
          :key="item.link.href"
          class="mid:even:[&>a]:bg-surface @container"
          :style="longWord(item.link.label)"
        >
          <component
            :is="item.link.as ?? 'a'"
            v-bind="item.link.as ? { to: item.link.href } : { href: item.link.href }"
            class="department-plain bg-surface-strong eldra-focus group font-heading mid:min-h-[150px] mid:px-5 mid:pt-4 mid:pb-[18px] mid:text-2xl flex h-full min-h-[110px] items-end justify-between gap-2 rounded-lg px-4 py-3.5 text-xl leading-[1.1] font-bold"
          >
            <span
              class="word-fit min-w-0 break-words decoration-2 underline-offset-4 [--word-line:calc(100cqi-4rem)] group-hover:underline"
              >{{ item.link.label }}</span
            >
            <EldraIcon name="arrow-right" size="lg" class="shrink-0" />
          </component>
        </li>
      </ul>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('departments.hintLabel')"
    :help="t('departments.hintHelp')"
  />
</template>
