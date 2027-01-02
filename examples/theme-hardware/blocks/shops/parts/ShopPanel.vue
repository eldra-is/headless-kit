<script setup lang="ts">
import { Link, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import UiImage from '../../../app/components/ui/UiImage.vue';
import { useEditing } from '../../../app/composables/useEditing';
import { useToday } from '../../../app/composables/useToday';
import {
  hasHours,
  timesOf,
  WEEKDAYS,
  writtenHours,
  type SpecialDay,
  type Weekday,
} from '../../../app/utils/openingHours';
import { telHref, type Shop } from './shop';
import { longWord } from '../../../app/utils/longWord';

const props = defineProps<{ shop: Shop; index: number; entryId: string; special: SpecialDay[] }>();
const { t } = useI18n();
const editing = useEditing();
const today = useToday();
/** Today has the hours of today, also when it is a holiday. */
function textOf(day: Weekday): string | undefined {
  const other =
    day === today.value?.weekday && props.special.find(({ date }) => date === today.value?.date);
  return other ? other.hours : props.shop.hours[day];
}
const ACTION = 'inline-flex min-h-11 items-center font-semibold underline-offset-4';
const LABEL = { label: 'inline-flex items-center gap-2' };
</script>

<template>
  <li class="bg-surface flex flex-col overflow-hidden rounded-lg">
    <div
      class="shop-top mid:h-60 mid:px-7 mid:py-6 relative flex h-[130px] items-end px-6 py-5"
      :class="!shop.picture && (index === 0 ? 'bg-signal text-signal-contrast' : 'pegboard')"
    >
      <UiImage
        v-if="shop.picture"
        :src="shop.picture.url"
        alt=""
        :framing="shop.picture.framing"
        :entry-id="entryId"
        :field-path="`items.${index}.picture`"
        fill
        sizes="(min-width: 1101px) 33vw, 100vw"
      />
      <h2
        v-if="shop.picture"
        class="bg-background relative flex min-h-12 max-w-full items-center rounded-(--eldra-button-radius) px-5 py-1 text-lg leading-tight font-bold"
      >
        {{ shop.name }}
      </h2>
      <h2
        v-else
        class="shop-name word-room mid:text-[2.75rem] w-full min-w-0 text-[2.25rem] leading-[1.05] font-extrabold tracking-[-0.02em] break-words"
        :style="longWord(shop.name)"
      >
        <span>{{ shop.name }}</span>
      </h2>
    </div>
    <div class="mid:px-7 mid:pb-7 flex grow flex-col px-6 pt-5 pb-6">
      <p v-if="shop.address" class="text-lg font-semibold">{{ shop.address }}</p>
      <dl v-if="hasHours(shop.hours)" class="mt-4 mb-5 grid grid-cols-[auto_1fr] gap-x-5">
        <template v-for="day in WEEKDAYS" :key="day">
          <dt class="py-1.5" :class="day === today?.weekday && 'font-bold'">
            {{ t(`days.${day}`)
            }}<VisuallyHidden v-if="day === today?.weekday"
              >{{ ' ' }}{{ t('hours.today') }}</VisuallyHidden
            >
          </dt>
          <dd class="py-1.5 text-right" :class="day === today?.weekday && 'font-bold'">
            {{ writtenHours(textOf(day)) ?? t('hours.shut') }}
            <span
              v-if="editing && shop.hours[day] && timesOf(shop.hours[day]) === null"
              class="text-danger block text-sm"
              >{{ t('hours.invalid') }}</span
            >
          </dd>
        </template>
      </dl>
      <div class="mt-auto flex flex-wrap gap-x-7">
        <Link v-if="shop.phone" :href="telHref(shop.phone)" :class="ACTION" :classes="LABEL"
          ><EldraIcon name="phone" size="md" /><VisuallyHidden>{{
            t('shops.phone')
          }}</VisuallyHidden
          >{{ shop.phone }}</Link
        >
        <Link v-if="shop.mapLink" :href="shop.mapLink" :class="ACTION" :classes="LABEL"
          ><EldraIcon name="map-pin" size="md" />{{ t('shops.map')
          }}<VisuallyHidden>: {{ shop.name }}</VisuallyHidden></Link
        >
      </div>
    </div>
  </li>
</template>
