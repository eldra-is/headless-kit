<script setup lang="ts">
/** The box that puts a product in the comparison, and takes it out again. */
import { computed, ref } from 'vue';
import { Checkbox } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useCompare } from '../composables/useCompare';

const props = defineProps<{
  handle: string;
  title: string;
  image: string | null;
  label?: string;
}>();
const { t } = useI18n();
const compare = useCompare();
const isIn = computed(() => compare.has(props.handle));

const box = ref<InstanceType<typeof Checkbox> | null>(null);
async function toggle(): Promise<void> {
  await compare.toggle({ handle: props.handle, title: props.title, image: props.image });
  // The browser has ticked the box already, whether or not there was room for the product.
  const input = (box.value?.$el as HTMLElement | undefined)?.querySelector('input');
  if (input) input.checked = isIn.value;
}
</script>

<template>
  <Checkbox
    ref="box"
    :data-compare="handle"
    size="lg"
    :model-value="isIn"
    class="min-h-10 content-center font-semibold"
    :classes="{ label: 'font-semibold' }"
    @change="toggle"
  >
    {{ label ?? t('compare.add') }}<span class="sr-only">: {{ title }}</span>
  </Checkbox>
</template>
