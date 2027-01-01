<script setup lang="ts">
/** Up to two buttons that lead somewhere, side by side and as wide as the screen of a phone. */
import { computed } from 'vue';
import { Button } from '@eldrajs/ui';
import { useThemeLinks } from '../composables/useThemeLinks';

interface WrittenButton {
  label?: string;
  link?: unknown;
}
const MAX = 2;

const props = defineProps<{ buttons?: readonly WrittenButton[] }>();
const { themeLink } = useThemeLinks();
const shown = computed(() =>
  (props.buttons ?? []).slice(0, MAX).flatMap(({ link, label }) => {
    const button = themeLink(link, label);
    return button === null || button.label === '' ? [] : [button];
  })
);
</script>

<template>
  <div v-if="shown.length > 0" class="link-buttons max-mid:*:flex-1 flex flex-wrap gap-2">
    <Button
      v-for="button in shown"
      :key="button.href + button.label"
      variant="primary"
      :href="button.href"
      :as="button.as"
      class="word-button underline-hover px-7"
      >{{ button.label }}</Button
    >
  </div>
</template>
