<script setup lang="ts">
/** The wall beside a room's photo, with a window in it and the view from that room. */
import UiImageSlot from './UiImageSlot.vue';

defineProps<{
  view?: EldraMedia | null;
  label?: string;
  /** The list of rooms: on a phone the wall is a narrow one beside the room's facts. */
  small?: boolean;
  entryId?: string;
  fieldPath?: string;
}>();
</script>

<template>
  <div
    data-section="primary"
    class="window-wall bg-primary text-primary-contrast @mid:h-[420px] @mid:gap-6 @mid:p-7 @mid:text-body @big:h-[540px] flex flex-col items-center justify-center rounded-md"
    :class="small ? 'gap-2.5 p-3.5 text-center text-sm leading-[1.3]' : 'text-body gap-4 px-5 py-8'"
  >
    <div
      class="window border-primary-contrast @mid:w-[210px] @mid:border-12 @big:w-[min(88%,312px)] relative aspect-3/4 flex-none"
      :class="small ? 'w-full border-6' : 'w-[200px] border-8'"
    >
      <UiImageSlot
        :picture="view"
        empty="ridges"
        square
        sizes="312px"
        class="h-full w-full"
        :entry-id="entryId"
        :field-path="fieldPath"
      />
      <span
        class="bg-primary-contrast @mid:w-2 pointer-events-none absolute inset-y-0 left-1/2 w-1 -translate-x-1/2"
        aria-hidden="true"
      />
      <span
        class="bg-primary-contrast @mid:h-2 pointer-events-none absolute inset-x-0 top-[30%] h-1"
        aria-hidden="true"
      />
    </div>
    <p v-if="label || $slots.default" class="flex flex-col items-center gap-1.5 text-center">
      <span v-if="label">{{ label }}</span>
      <slot />
    </p>
  </div>
</template>
