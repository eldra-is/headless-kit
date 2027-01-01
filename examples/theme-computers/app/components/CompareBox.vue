<script setup lang="ts">
/** The box that puts a product in the comparison, and takes it out again. */
import { computed, ref } from 'vue';
import { Checkbox } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useCompare } from '../composables/useCompare';

const props = defineProps<{ handle: string; title: string; image: string | null; label?: string }>();
const { t } = useI18n();
const compare = useCompare();
const isIn = computed(() => compare.has(props.handle));

// A box that was refused is drawn again as it was: the browser had already ticked it.
const drawn = ref(0);
async function toggle(): Promise<void> {
  const before = isIn.value;
  await compare.toggle({ handle: props.handle, title: props.title, image: props.image });
  if (isIn.value === before) drawn.value += 1;
}
</script>

<template>
  <Checkbox
    :key="drawn"
    size="lg"
    :model-value="isIn"
    class="min-h-10 content-center font-semibold"
    :classes="{ label: 'font-semibold' }"
    @change="toggle"
  >
    {{ label ?? t('compare.add') }}<span class="sr-only">: {{ title }}</span>
  </Checkbox>
</template>
