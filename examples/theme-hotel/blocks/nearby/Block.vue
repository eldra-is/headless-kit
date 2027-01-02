<script setup lang="ts">
/** The first three places to see, read from the page that describes them all. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { usePublishedBlocks } from '../../app/composables/usePublishedBlocks';
import { useUiId } from '../../app/composables/useUiId';
import { anchorsOf } from '../../app/utils/anchor';
import { authorText } from '../../app/utils/authorText';
import { useWideSizes } from '../../app/composables/useWideSizes';

const props = defineProps<{ entry: EldraBlockEntry<'nearby'> }>();
const { data, entryId } = useBlockData(props, 'nearby');
const { t } = useI18n();
const editing = useEditing();
const headingId = `nearby-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const pages = usePublishedBlocks({
  block: 'places',
  fields: ['items'],
  limit: 1,
});
const places = computed(() =>
  (pages.value[0]?.data.items ?? []).filter(({ name }) => authorText(name) !== '')
);
const firstThree = computed(() => {
  const anchors = anchorsOf(places.value.map(({ name }) => name));
  return places.value.slice(0, 3).map(({ name, distance }, at) => ({
    name: authorText(name),
    distance: authorText(distance),
    href: `${pages.value[0]!.path}#${anchors[at]}`,
  }));
});
const picture = computed(() => data.value.picture ?? places.value[0]?.picture);
const wideSizes = useWideSizes();
</script>

<template>
  <Section
    v-if="firstThree.length > 0 || editing"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container width="wide" class="part">
      <div class="nearby @mid:grid-cols-3 grid grid-cols-1 gap-2">
        <UiImageSlot
          :picture="picture"
          empty="ridges"
          :sizes="wideSizes"
          class="nearby-photo @mid:col-span-2 @mid:aspect-auto @mid:h-auto @mid:min-h-[420px] @big:min-h-[540px] aspect-3/2"
          :entry-id="data.picture ? entryId : undefined"
          :field-path="data.picture ? 'picture' : undefined"
        />
        <div
          class="nearby-panel bg-surface @mid:min-h-[420px] @mid:p-6 @big:min-h-[540px] @big:p-10 flex flex-col justify-between gap-5 rounded-md px-5 py-7"
        >
          <h2 v-if="heading" :id="headingId" class="text-panel">{{ heading }}</h2>
          <EditorPlaceholder v-else inline :label="t('editor.heading')" />
          <EditorPlaceholder
            v-if="firstThree.length === 0"
            inline
            :label="t('editor.places')"
            :help="t('editor.placesHelp')"
          />
          <ul v-else>
            <li
              v-for="place in firstThree"
              :key="place.href"
              class="border-border border-t py-4 last:pb-0"
            >
              <Link
                :href="place.href"
                :as="EldraRouterLink"
                variant="standalone"
                :underline="false"
                class="font-heading text-[1.5rem] leading-[1.2]"
                >{{ place.name }}</Link
              >
              <span
                v-if="place.distance"
                class="text-muted mt-0.5 block text-base leading-normal"
                >{{ place.distance }}</span
              >
            </li>
          </ul>
        </div>
      </div>
    </Container>
  </Section>
</template>
