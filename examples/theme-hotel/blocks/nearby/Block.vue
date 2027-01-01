<script setup lang="ts">
/** The first three places to see, read from the page that describes them all. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { usePublishedPages } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { anchorOf } from '../../app/utils/anchor';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'nearby'> }>();
const { data, entryId } = useBlockData(props, 'nearby');
const { t } = useI18n();
const editing = useEditing();
const headingId = `nearby-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const { items: pages } = usePublishedPages<Partial<EldraBlockData['places']>>({
  block: 'places',
  fields: ['items'],
  limit: 1,
});
const places = computed(() =>
  (pages.value[0]?.data.items ?? []).filter(({ name }) => authorText(name) !== '')
);
const firstThree = computed(() =>
  places.value.slice(0, 3).map(({ name, distance }) => ({
    name: authorText(name),
    distance: authorText(distance),
    href: `${pages.value[0]!.path}#${anchorOf(name)}`,
  }))
);
const picture = computed(() => data.value.picture ?? places.value[0]?.picture);
</script>

<template>
  <Section
    v-if="firstThree.length > 0 || editing"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container width="wide" class="@mid:pt-30 pt-18">
      <div class="@mid:grid-cols-3 grid grid-cols-1 gap-2">
        <UiImageSlot
          :picture="picture"
          empty="ridges"
          sizes="(min-width: 43.8125rem) 66vw, 100vw"
          class="@mid:col-span-2 @mid:aspect-auto @mid:h-auto @mid:min-h-[420px] @big:min-h-[540px] aspect-3/2"
          :entry-id="data.picture ? entryId : undefined"
          :field-path="data.picture ? 'picture' : undefined"
        />
        <div
          class="bg-surface @mid:min-h-[420px] @mid:p-6 @big:min-h-[540px] @big:p-10 flex flex-col justify-between gap-5 rounded-md px-5 py-7"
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
