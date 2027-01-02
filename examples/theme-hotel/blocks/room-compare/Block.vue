<script setup lang="ts">
/** Every room side by side, each fact on the same line as the others', read from the rooms' own pages. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import RoomPrice from '../../app/components/RoomPrice.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRooms, type Room } from '../../app/composables/useRooms';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'room-compare'> }>();
const { data } = useBlockData(props, 'room-compare');
const { t } = useI18n();
const editing = useEditing();

const rooms = useRooms();
const linkLabel = computed(() => authorText(data.value.linkLabel) || t('room.open'));
/** What at least one room says stands on the same line of each of them. */
const FACTS = ['guests', 'size', 'bed', 'viewLabel'] as const;
const said = (fact: keyof Room['data']): boolean =>
  rooms.value.some(({ data: room }) => authorText(room[fact] as string | undefined) !== '');
const facts = computed(() => FACTS.filter(said));
const hasPrices = computed(() => said('price'));
</script>

<template>
  <Section v-if="rooms.length > 0 || editing" spacing="none">
    <Container width="wide" class="@mid:pt-11 pt-7">
      <EditorPlaceholder
        v-if="rooms.length === 0"
        :label="t('editor.rooms')"
        :help="t('editor.roomsHelp')"
      />
      <div v-else class="@mid:grid-cols-3 @mid:gap-x-2 @mid:gap-y-0 grid grid-cols-1 gap-y-12">
        <article
          v-for="room in rooms"
          :key="room.id"
          class="eldra-focus eldra-focus-proxy @mid:row-span-8 @mid:grid-cols-1 @mid:grid-rows-subgrid @mid:[&:nth-child(n+4)]:mt-12 relative grid grid-cols-2 content-start gap-x-4 rounded-md"
        >
          <UiImageSlot
            :picture="room.data.picture"
            empty="bed"
            sizes="(min-width: 43.8125rem) 33vw, 100vw"
            class="@mid:aspect-4/5 col-span-full aspect-3/2"
          />
          <h2
            class="room-name @mid:text-[1.625rem] @big:text-[2rem] col-span-full mt-5 mb-3 text-[1.75rem]"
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
          </h2>
          <p
            v-for="fact in facts"
            :key="fact"
            class="text-muted border-border border-t py-2.75 pr-4"
            :class="{ '@mid:block hidden': authorText(room.data[fact]) === '' }"
          >
            {{ authorText(room.data[fact]) }}
          </p>
          <div
            v-if="hasPrices"
            class="border-border @mid:empty:block col-span-full border-t py-2.75 font-semibold empty:hidden"
          >
            <RoomPrice :price="room.data.price" />
          </div>
          <span class="text-link col-span-full mt-0.5 justify-self-start" aria-hidden="true">{{
            linkLabel
          }}</span>
        </article>
      </div>
    </Container>
  </Section>
</template>
