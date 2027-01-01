<script setup lang="ts">
/** The rooms beside the one whose page this is, read from their own pages. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import RoomPrice from '../../app/components/RoomPrice.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRooms } from '../../app/composables/useRooms';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { roomLine } from '../../app/utils/roomLine';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'other-rooms'> }>();
const { data } = useBlockData(props, 'other-rooms');
const { t } = useI18n();
const editing = useEditing();
const headingId = `other-rooms-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const rooms = useRooms({ excludeCurrent: true });
</script>

<template>
  <Section
    v-if="rooms.length > 0 || editing"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container width="wide" class="part">
      <h2 v-if="heading" :id="headingId" :style="longWord(heading)" class="text-h2 mb-9">
        {{ heading }}
      </h2>
      <EditorPlaceholder v-else-if="editing" inline class="mb-9" :label="t('editor.heading')" />
      <EditorPlaceholder
        v-if="rooms.length === 0"
        :label="t('editor.rooms')"
        :help="t('editor.roomsHelp')"
      />
      <div v-else class="@mid:grid-cols-2 @mid:gap-y-12 grid grid-cols-1 gap-x-2 gap-y-9">
        <article
          v-for="room in rooms"
          :key="room.id"
          class="eldra-focus eldra-focus-proxy relative rounded-md"
        >
          <UiImageSlot
            :picture="room.data.picture"
            empty="bed"
            sizes="(min-width: 43.8125rem) 50vw, 100vw"
            class="@mid:aspect-auto @mid:h-[360px] @big:h-[460px] aspect-3/2"
          />
          <component
            :is="heading ? 'h3' : 'h2'"
            :style="longWord(authorText(room.data.name))"
            class="room-name text-h3 mt-5 mb-1.5"
          >
            <Link
              :href="room.path"
              :as="EldraRouterLink"
              variant="standalone"
              :underline="false"
              class="outline-none after:absolute after:inset-0"
              style="--eldra-focus-alpha: 0"
              >{{ authorText(room.data.name) }}</Link
            >
          </component>
          <p class="text-muted">{{ roomLine(room.data) }}</p>
          <RoomPrice :price="room.data.price" class="font-semibold" />
        </article>
      </div>
    </Container>
  </Section>
</template>
