<script setup lang="ts">
/** One sentence, in letters large enough to stand alone between pictures. */
import { Section } from '@eldrajs/ui';
import { useBlockData } from '../../app/composables/useBlockData';

const props = defineProps<{ entry: EldraBlockEntry<'statement'> }>();
const { data } = useBlockData(props, 'statement');
</script>

<template>
  <Section v-if="data.text" spacing="none">
    <p
      class="px-[var(--gut)] py-[var(--part)] text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.1] tracking-[-0.035em] [overflow-wrap:anywhere]"
    >
      <span class="block max-w-[18em]">{{ data.text }}</span>
    </p>
  </Section>
</template>
