<script setup lang="ts">
/** One or two buttons on a line of their own. */
import { Section } from '@eldrajs/ui';
import LinkButtons from '../../app/components/LinkButtons.vue';
import { useBlockData } from '../../app/composables/useBlockData';

const props = defineProps<{ entry: EldraBlockEntry<'buttons'> }>();
const { data } = useBlockData(props, 'buttons');
</script>

<template>
  <Section spacing="none">
    <LinkButtons :buttons="data.buttons" class="px-[var(--gut)] py-[var(--part)]" />
  </Section>
</template>
