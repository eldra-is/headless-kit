<script setup lang="ts">
/** Places to see: one over the whole width, then two beside each other, and again. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import PanelRow from '../../app/components/PanelRow.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { anchorsOf } from '../../app/utils/anchor';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'places'> }>();
const { data, entryId } = useBlockData(props, 'places');
const { t } = useI18n();
const editing = useEditing();

const places = computed(() => {
  const named = (data.value.items ?? []).flatMap((item, index) =>
    authorText(item.name) === '' ? [] : [{ item, index }]
  );
  const anchors = anchorsOf(named.map(({ item }) => item.name));
  return named.map(({ item, index }, at) => ({
    index,
    anchor: anchors[at]!,
    name: authorText(item.name),
    distance: authorText(item.distance),
    text: authorText(item.text),
    picture: item.picture,
  }));
});
type Place = (typeof places.value)[number];
const rows = computed(() => {
  const found: Place[][] = [];
  for (let at = 0; at < places.value.length;) {
    const count = found.length % 2 === 0 ? 1 : 2;
    found.push(places.value.slice(at, at + count));
    at += count;
  }
  return found;
});
</script>

<template>
  <Section v-if="places.length > 0 || editing" spacing="none">
    <Container width="wide" class="pt-11">
      <EditorPlaceholder v-if="places.length === 0" :label="t('editor.items')" />
      <div class="grid grid-cols-1 gap-18">
        <template v-for="(row, at) in rows" :key="at">
          <section
            v-if="row.length === 1"
            :id="row[0]!.anchor"
            :aria-labelledby="`${row[0]!.anchor}-name`"
          >
            <PanelRow>
              <template #picture="{ box, sizes }">
                <UiImageSlot
                  :picture="row[0]!.picture"
                  empty="ridges"
                  :sizes="sizes"
                  :class="box"
                  :entry-id="entryId"
                  :field-path="`items.${row[0]!.index}.picture`"
                />
              </template>
              <h2 :id="`${row[0]!.anchor}-name`" class="text-panel">{{ row[0]!.name }}</h2>
              <p v-if="row[0]!.distance" class="@mid:mt-2.5 mt-3.5 font-semibold">
                {{ row[0]!.distance }}
              </p>
              <p v-if="row[0]!.text" class="@mid:mt-2 mt-3">{{ row[0]!.text }}</p>
            </PanelRow>
          </section>
          <div v-else class="@mid:grid-cols-2 grid grid-cols-1 gap-x-2 gap-y-9">
            <section
              v-for="place in row"
              :id="place.anchor"
              :key="place.index"
              :aria-labelledby="`${place.anchor}-name`"
            >
              <UiImageSlot
                :picture="place.picture"
                empty="ridges"
                sizes="(min-width: 43.8125rem) 50vw, 100vw"
                class="@mid:aspect-auto @mid:h-[360px] @big:h-[460px] aspect-3/2"
                :entry-id="entryId"
                :field-path="`items.${place.index}.picture`"
              />
              <h2 :id="`${place.anchor}-name`" class="place-name mt-5 mb-1.5 text-[2rem]">
                {{ place.name }}
              </h2>
              <p v-if="place.distance" class="font-semibold">{{ place.distance }}</p>
              <p v-if="place.text" class="text-muted mt-2 max-w-[30rem]">{{ place.text }}</p>
            </section>
          </div>
        </template>
      </div>
    </Container>
  </Section>
</template>
