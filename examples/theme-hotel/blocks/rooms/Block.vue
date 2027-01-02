<script setup lang="ts">
/**
 * The rooms on the front page: one at a time beside the view from its window, picked by the row
 * under it. On a phone every room is shown and nothing is picked. All of them are in the page either
 * way, so a visitor without scripts still gets their names, prices and links.
 */
import { computed, ref } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import RoomPrice from '../../app/components/RoomPrice.vue';
import WindowWall from '../../app/components/WindowWall.vue';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRooms } from '../../app/composables/useRooms';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { roomLine } from '../../app/utils/roomLine';
import { useWideSizes } from '../../app/composables/useWideSizes';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'rooms'> }>();
const { data } = useBlockData(props, 'rooms');
const { t } = useI18n();
const editing = useEditing();
const authorLink = useAuthorLink();
const headingId = `rooms-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const all = computed(() => authorLink(data.value.link, data.value.linkLabel));
const published = useRooms();
const rooms = computed(() => published.value.slice(0, data.value.limit ?? 3));

const picked = ref<string | null>(null);
const shown = computed(
  () =>
    rooms.value.find(({ id }) => id === picked.value)?.id ?? (rooms.value[1] ?? rooms.value[0])?.id
);
const wideSizes = useWideSizes('62.5625rem');
</script>

<template>
  <Section
    v-if="rooms.length > 0 || editing"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container width="wide" class="rooms-part part">
      <div class="rooms-head flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 v-if="heading" :id="headingId" :style="longWord(heading)" class="text-h2 min-w-0">
          {{ heading }}
        </h2>
        <EditorPlaceholder v-else-if="editing" inline :label="t('editor.heading')" />
        <Link v-if="all" v-bind="all.to" variant="standalone" class="text-link">{{
          all.label
        }}</Link>
      </div>

      <EditorPlaceholder
        v-if="rooms.length === 0"
        class="mt-9"
        :label="t('editor.rooms')"
        :help="t('editor.roomsHelp')"
      />
      <div
        v-else
        class="rooms @mid:mt-9 @mid:grid-cols-3 @mid:gap-x-2 @mid:gap-y-0 mt-5 grid grid-cols-1 gap-y-10"
      >
        <article
          v-for="room in rooms"
          :key="room.id"
          class="@mid:contents grid gap-x-4 gap-y-2 @min-[16rem]:grid-cols-[var(--window,140px)_minmax(0,1fr)]"
          :style="longWord(authorText(room.data.name))"
        >
          <UiImageSlot
            :picture="room.data.picture"
            empty="bed"
            :sizes="wideSizes"
            class="room-photo @mid:col-start-1 @mid:row-start-1 @mid:aspect-auto @mid:h-[420px] @big:h-[540px] aspect-3/2 @min-[16rem]:col-span-2"
            :class="{ '@mid:hidden': room.id !== shown }"
          />
          <div
            class="room-info eldra-focus @mid:col-start-auto @mid:mt-6 @mid:self-start @mid:pr-3 @mid:pb-5 @mid:flex-wrap relative flex items-start gap-4 self-center rounded-[2px] py-2 @min-[16rem]:col-start-2 @min-[16rem]:row-start-2"
            :class="
              rooms.length === 1
                ? '@mid:col-span-2 @mid:pt-0'
                : [
                    'eldra-focus-proxy',
                    room.id === shown
                      ? '@mid:border-primary @mid:border-t-3 @mid:pt-4.5'
                      : '@mid:border-border @mid:border-t @mid:pt-5',
                  ]
            "
          >
            <UiImageSlot
              v-if="rooms.length > 1"
              :picture="room.data.picture"
              empty="bed"
              decorative
              sizes="96px"
              class="room-thumb @mid:block @big:size-24 hidden size-16 flex-none"
            />
            <div class="@mid:flex-[1_1_min-content] min-w-0">
              <h3 class="room-name text-h3 mb-1.5">
                <Link
                  :href="room.path"
                  :as="EldraRouterLink"
                  variant="standalone"
                  :underline="false"
                  :class="{ '@mid:hidden': rooms.length > 1 }"
                  >{{ authorText(room.data.name) }}</Link
                >
                <button
                  v-if="rooms.length > 1"
                  type="button"
                  :aria-pressed="room.id === shown"
                  class="@mid:inline hidden cursor-pointer text-left outline-none after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-[0.2em]"
                  @click="picked = room.id"
                >
                  {{ authorText(room.data.name) }}
                </button>
              </h3>
              <p class="text-muted">{{ roomLine(room.data) }}</p>
              <RoomPrice :price="room.data.price" class="font-semibold" />
            </div>
          </div>
          <WindowWall
            small
            :view="room.data.view"
            :label="authorText(room.data.viewLabel)"
            class="@mid:col-start-3 @mid:row-start-1 @min-[16rem]:col-start-1 @min-[16rem]:row-start-2"
            :class="{ '@mid:hidden': room.id !== shown }"
          >
            <Link
              :href="room.path"
              :as="EldraRouterLink"
              variant="standalone"
              class="text-link @mid:inline-block hidden"
              >{{ t('room.open')
              }}<span class="sr-only">: {{ authorText(room.data.name) }}</span></Link
            >
          </WindowWall>
        </article>
      </div>
    </Container>
  </Section>
</template>
