<script setup lang="ts">
/** A tip to the newsroom: why to send one on the left, the form on the right, and a thank you in its place. */
import { computed } from 'vue';
import { Container, Link, Section } from '@eldrajs/ui';
import { useBlockData } from '../../app/composables/useBlockData';
import TipForm from './parts/TipForm.vue';

const props = defineProps<{ entry: EldraBlockEntry<'tip-form'> }>();
const { data } = useBlockData(props, 'tip-form');
const formKey = computed(() => (data.value.formKey ?? '').trim() || 'tip');
</script>

<template>
  <Section spacing="none">
    <Container
      width="wide"
      class="mid:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] mid:gap-x-12 mid:gap-y-10 mid:pt-9 mid:pb-28 broad:gap-x-22 grid grid-cols-1 gap-10 pt-5 pb-18"
    >
      <div>
        <h1 v-if="data.heading" class="type-title mid:pb-5 pb-3.5">{{ data.heading }}</h1>
        <p v-if="data.text" class="text-stand">{{ data.text }}</p>
        <p v-if="data.photoNote || data.photoEmail" class="text-muted mid:mt-7 mt-4.5">
          {{ data.photoNote }}
          <template v-if="data.photoEmail">
            <br />
            <Link
              :href="`mailto:${data.photoEmail}`"
              class="font-semibold wrap-anywhere decoration-current"
              >{{ data.photoEmail }}</Link
            >
          </template>
        </p>
      </div>
      <TipForm
        :form-key="formKey"
        :success-title="data.successTitle"
        :privacy-link="data.privacyLink"
      />
    </Container>
  </Section>
</template>
