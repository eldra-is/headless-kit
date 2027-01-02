<script setup lang="ts">
/** How to reach the newsroom, in large letters. */
import { computed } from 'vue';
import { Button, Container, Link, Section } from '@eldrajs/ui';
import { useEldraLink } from '@eldrajs/theme-vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { authorText } from '../../app/utils/authorText';
import { plainText } from '../../app/utils/plainText';
import { isInternalHref } from '../../app/utils/links';

const props = defineProps<{ entry: EldraBlockEntry<'contact-panel'> }>();
const { data } = useBlockData(props, 'contact-panel');
const resolveLink = useEldraLink();
const button = computed(() => resolveLink(data.value.button)?.href ?? null);
const buttonLabel = computed(
  () => authorText(data.value.buttonLabel) || resolveLink(data.value.button)?.label || ''
);
const heading = computed(() => authorText(data.value.heading));
const label = computed(() => authorText(data.value.label));
const text = computed(() => authorText(data.value.text));
const ways = computed(() =>
  [
    { text: authorText(data.value.email), href: `mailto:${plainText(data.value.email)}` },
    {
      text: authorText(data.value.phone),
      href: `tel:${plainText(data.value.phone).replace(/[^\d+]/g, '')}`,
    },
  ].filter(({ text }) => text)
);
</script>

<template>
  <Section spacing="none">
    <Container width="wide" class="mid:pb-26 pb-18">
      <h1 v-if="heading" class="type-title mid:pt-9 mid:pb-10 pt-5 pb-6">
        {{ heading }}
      </h1>
      <div
        v-if="ways.length > 0 || text || button"
        class="bg-surface mid:items-end mid:gap-x-18 mid:px-14 mid:py-13 grid grid-cols-1 gap-7 rounded-lg px-6 py-7.5"
        :class="ways.length > 0 && 'mid:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'"
      >
        <div v-if="ways.length > 0">
          <h2 v-if="label" class="type-tile mb-2.5 leading-normal!">{{ label }}</h2>
          <p
            v-for="way in ways"
            :key="way.href"
            class="font-heading mid:text-4xl mid:leading-tight text-2xl leading-tight font-bold tracking-[-0.025em] wrap-anywhere"
          >
            <Link :href="way.href" :underline="false" class="hover:decoration-[0.07em]">{{
              way.text
            }}</Link>
          </p>
        </div>
        <div>
          <p v-if="text">{{ text }}</p>
          <Button
            variant="primary"
            v-if="button && buttonLabel"
            :href="button"
            :as="isInternalHref(button) ? EldraRouterLink : undefined"
            class="mid:w-auto mt-5 w-full px-7"
            >{{ buttonLabel }}</Button
          >
        </div>
      </div>
    </Container>
  </Section>
</template>
