<script setup lang="ts">
/** On a phone, the button to buy at the foot of the window once the one in the page has scrolled away. */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Button } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';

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
  observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1)!;
    shown.value = !entry.isIntersecting && entry.boundingClientRect.top < 0;
  });
  observer.observe(props.target);
}
onMounted(follow);
watch(() => props.target, follow);

// What is focused by Tab must not end up behind the bar.
const ROOM = '5.5rem';
watch(shown, (isShown) => {
  document.documentElement.style.scrollPaddingBottom = isShown ? ROOM : '';
});
onBeforeUnmount(() => {
  observer?.disconnect();
  document.documentElement.style.scrollPaddingBottom = '';
});
</script>

<template>
  <div
    v-if="shown"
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
