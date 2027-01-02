<script setup lang="ts">
/** On a phone, the button to buy at the foot of the window once the one in the page has scrolled away. */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Button } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useFootBar } from '../../../app/composables/useFootBar';

const props = defineProps<{
  target: HTMLElement | null;
  title: string;
  meta: string;
  label: string;
  busy: boolean;
}>();
const emit = defineEmits<{ add: [] }>();
const { t } = useI18n();

const shown = ref(false);
let observer: IntersectionObserver | undefined;
function follow(): void {
  observer?.disconnect();
  if (props.target === null || typeof IntersectionObserver === 'undefined') return;
  // All that is below the window counts as in it, so a jump past the button is seen too.
  observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1)!;
      shown.value = !entry.isIntersecting && entry.boundingClientRect.top < 0;
    },
    { rootMargin: '0px 0px 100000px' }
  );
  observer.observe(props.target);
}
onMounted(follow);
watch(() => props.target, follow);

const bar = ref<HTMLElement | null>(null);
useFootBar('buy', bar);
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div
    v-if="shown"
    ref="bar"
    data-foot-bar
    role="region"
    :aria-label="t('product.quickAdd')"
    class="border-border bg-background z-sticky mid:hidden fixed inset-x-0 bottom-0 flex items-center gap-3 border-t px-4 py-3"
  >
    <div class="min-w-0 flex-1 text-[0.9375rem] leading-[1.35]">
      <p class="truncate font-bold">{{ title }}</p>
      <p class="text-muted truncate">{{ meta }}</p>
    </div>
    <Button
      type="button"
      variant="primary"
      size="lg"
      :loading="busy"
      :label="label"
      class="shrink-0 font-bold"
      @click="emit('add')"
      >{{ label }}</Button
    >
  </div>
</template>
