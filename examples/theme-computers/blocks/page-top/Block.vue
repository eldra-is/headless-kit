<script setup lang="ts">
/** The title of a page on the theme's blue, with room for a few things that lie on it. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { pageName } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

const MAX_PICTURES = 3;

const props = defineProps<{ entry: EldraBlockEntry<'page-top'> }>();
const { data } = useBlockData(props, 'page-top');
const { t } = useI18n();
const editing = useEditing();
const { route } = useStorefront();
const headingId = `page-top-${useUiId()}`;

const heading = computed(() => {
  const own = data.value.heading ?? '';
  if (authorText(own) !== '') return own;
  const page = pageName(route.path ?? '');
  if (page === 'pages.shops') return t('hours.heading');
  return page === undefined ? '' : t(page);
});
const pictures = computed(() =>
  (data.value.pictures ?? [])
    .flatMap(({ picture }) => (picture?.url ? [picture.url] : []))
    .slice(0, MAX_PICTURES)
);
</script>

<template>
  <Section
    v-if="heading"
    spacing="none"
    as="header"
    :labelled-by="headingId"
    class="pb-[var(--eldra-section-md)] has-[+.shops-full]:pb-0"
  >
    <Container width="wide">
      <div
        data-section="primary"
        class="page-top bg-primary text-primary-contrast mid:mx-0 -mx-1 grid items-center overflow-hidden rounded-xl"
        :class="
          pictures.length > 0
            ? 'mid:min-h-[300px] mid:grid-cols-[1fr_1.25fr]'
            : 'mid:min-h-[180px] min-h-[140px]'
        "
      >
        <h1
          :id="headingId"
          class="text-poster word-room mid:p-11 min-w-0 px-5 py-7 break-words"
          :style="longWord(heading)"
        >
          <span>{{ heading }}</span>
        </h1>
        <div v-if="pictures.length > 0" class="things">
          <img v-for="picture in pictures" :key="picture" :src="picture" alt="" />
        </div>
      </div>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('pageTop.hintLabel')"
    :help="t('pageTop.hintHelp')"
  />
</template>

<style scoped>
.things {
  position: relative;
  height: 180px;
}
.things img {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  max-height: 86%;
  object-fit: contain;
  filter: drop-shadow(0 3px 3px color-mix(in srgb, var(--color-text) 45%, transparent));
}
.things img:nth-child(1) {
  left: 2%;
  width: 38%;
}
.things img:nth-child(2) {
  left: 45%;
  width: 22%;
}
.things img:nth-child(3) {
  left: 71%;
  width: 25%;
}
@media (width >= 40rem) {
  .things {
    height: 300px;
  }
}
</style>
