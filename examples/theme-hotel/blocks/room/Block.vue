<script setup lang="ts">
/**
 * One room, and the only place it is written down: the blocks that list rooms read this one on every
 * published page (`app/composables/useRooms.ts`).
 */
import { computed } from 'vue';
import { Button, Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import RoomPrice from '../../app/components/RoomPrice.vue';
import WindowWall from '../../app/components/WindowWall.vue';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { useWideSizes } from '../../app/composables/useWideSizes';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'room'> }>();
const { data, entryId } = useBlockData(props, 'room');
const { t } = useI18n();
const editing = useEditing();
const authorLink = useAuthorLink();
const headingId = `room-${useUiId()}`;

const name = computed(() => authorText(data.value.name));
const text = computed(() => authorText(data.value.text));
const priceNote = computed(() => authorText(data.value.priceNote));
const button = computed(() => authorLink(data.value.button, data.value.buttonLabel));
const facts = computed(() =>
  (data.value.facts ?? []).filter(
    ({ label, value }) => authorText(label) !== '' && authorText(value) !== ''
  )
);
const pictures = computed(() =>
  (data.value.morePictures ?? []).flatMap((picture, index) =>
    picture?.url === undefined ? [] : [{ picture, index }]
  )
);
const wideSizes = useWideSizes('62.5625rem');
</script>

<template>
  <Section v-if="name || editing" spacing="none" :labelled-by="name ? headingId : undefined">
    <Container width="wide" class="room pt-2">
      <div class="room-top @mid:grid-cols-3 grid grid-cols-1 gap-2">
        <UiImageSlot
          :picture="data.picture"
          empty="bed"
          priority
          :sizes="wideSizes"
          class="room-photo @mid:col-span-2 @mid:aspect-auto @mid:h-[420px] @big:h-[540px] aspect-3/2"
          :entry-id="entryId"
          field-path="picture"
        />
        <WindowWall
          :view="data.view"
          :label="authorText(data.viewLabel)"
          :entry-id="entryId"
          field-path="view"
        />
      </div>

      <div class="@mid:grid @mid:grid-cols-3 @mid:items-start @mid:pt-9 gap-x-2 pt-7">
        <div class="@mid:col-span-2">
          <h1 v-if="name" :id="headingId" :style="longWord(name)" class="text-h1">{{ name }}</h1>
          <EditorPlaceholder v-else inline :label="t('editor.heading')" />
          <p v-if="text" class="text-body-lg @mid:mt-5 mt-3 max-w-[34rem] text-balance">
            {{ text }}
          </p>
        </div>
        <div class="@mid:mt-0 mt-6">
          <RoomPrice :price="data.price" class="text-figure text-[2rem]" />
          <p v-if="priceNote" class="text-muted mt-1.5">{{ priceNote }}</p>
          <Button
            v-if="button"
            v-bind="button.to"
            variant="primary"
            size="lg"
            class="button-fits @mid:w-auto mt-5 w-full hover:underline hover:underline-offset-4"
            >{{ button.label }}</Button
          >
        </div>
      </div>

      <div v-if="facts.length > 0" class="part">
        <h2 class="sr-only">{{ t('room.about') }}</h2>
        <dl class="@mid:gap-8 @big:grid-cols-4 grid grid-cols-2 gap-x-4 gap-y-7">
          <div v-for="(fact, index) in facts" :key="index">
            <dt class="text-muted">{{ fact.label }}</dt>
            <dd class="fact text-figure @mid:text-[2rem] mt-1.5 text-[1.625rem]">
              {{ fact.value }}
            </dd>
          </div>
        </dl>
      </div>

      <ul
        v-if="pictures.length > 0"
        class="part @mid:grid-cols-2 @mid:[&>:last-child:nth-child(odd)]:col-span-2 grid grid-cols-1 gap-2"
      >
        <li v-for="{ picture, index } in pictures" :key="index">
          <UiImageSlot
            :picture="picture"
            empty="bed"
            sizes="(min-width: 43.8125rem) 50vw, 100vw"
            class="@mid:aspect-auto @mid:h-[360px] @big:h-[460px] aspect-3/2"
            :entry-id="entryId"
            :field-path="`morePictures.${index}`"
          />
        </li>
      </ul>
    </Container>
  </Section>
</template>
