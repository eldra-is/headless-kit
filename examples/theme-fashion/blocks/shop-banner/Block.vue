<script setup lang="ts">
/** The shop itself: a dark picture with where it is, when it is open, and the way to its page. */
import { computed } from 'vue';
import { Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import LinkButtons from '../../app/components/LinkButtons.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

const MAX_LINES = 3;

const props = defineProps<{ entry: EldraBlockEntry<'shop-banner'> }>();
const { data } = useBlockData(props, 'shop-banner');
const { t } = useI18n();
const headingId = `shop-${useUiId()}`;
const heading = computed(() => authorText(data.value.heading) || t('shop.visit'));
const lines = computed(() =>
  [data.value.address, ...(data.value.hours ?? []).slice(0, MAX_LINES)].filter((line) =>
    authorText(line)
  )
);
const button = computed(() => {
  const { link, label } = (data.value.button ?? {}) as { link?: EldraLink; label?: string };
  return [{ link, label: authorText(label) || t('shop.see') }];
});
</script>

<template>
  <Section
    spacing="none"
    :labelled-by="headingId"
    data-section="primary"
    class="shop picture-part text-primary-contrast relative flex min-h-[var(--photo-shop)] flex-col justify-end overflow-hidden"
  >
    <div class="shop-photo absolute inset-0" :class="data.image?.url && 'tint-60'">
      <UiImageSlot
        :picture="data.image"
        tone="ink"
        word-class="top-12 bottom-26 max-mid:bottom-[45%]"
      />
    </div>
    <div
      class="shop-words mid:grid-cols-[minmax(0,1fr)_auto_auto] mid:gap-12 mid:pb-8 relative z-[1] grid items-end gap-5 px-[var(--margin)] pt-16 pb-4"
    >
      <h2 :id="headingId" class="text-panel word-room w-full" :style="longWord(heading)">
        <span>{{ heading }}</span>
      </h2>
      <p v-if="lines.length > 0" class="max-w-80">
        <span v-for="(line, index) in lines" :key="index" class="block">{{ line }}</span>
      </p>
      <LinkButtons :buttons="button" class="mid:col-start-3" />
    </div>
  </Section>
</template>
