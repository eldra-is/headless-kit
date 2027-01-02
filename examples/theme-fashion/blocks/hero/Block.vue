<script setup lang="ts">
/** The picture that opens a page, with a few large words at its foot. The header lies on it (`main.css`,
 *  `data-opens-page`). */
import { computed } from 'vue';
import { EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import LinkButtons from '../../app/components/LinkButtons.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { pageName } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'hero'> }>();
const { data } = useBlockData(props, 'hero');
const { t } = useI18n();
const editing = useEditing();
const { route } = useStorefront();
const headingId = `hero-${useUiId()}`;

const picture = computed(() => (data.value.image?.url ? data.value.image : null));
/** A page always has a name for those who hear it, also while an author has not written one. */
const heading = computed(() => {
  if (authorText(data.value.heading) !== '') return data.value.heading;
  const page = pageName(route.path ?? '');
  return page === undefined || page === 'pages.home' ? '' : t(page);
});
const TINT = { light: 'tint-28', medium: 'tint-48' };
</script>

<template>
  <Section
    spacing="none"
    :labelled-by="headingId"
    :data-opens-page="picture ? 'picture' : ''"
    data-section="primary"
    class="hero picture-part relative mx-0 flex min-h-svh flex-col justify-end overflow-hidden"
    :class="picture ? 'text-primary-contrast' : 'text-accent-contrast'"
  >
    <div class="hero-photo absolute inset-0" :class="picture && TINT[data.tint ?? 'light']">
      <UiImageSlot
        :picture="picture"
        :alt="picture?.altText"
        tone="wine"
        word-class="top-24 bottom-34 max-mid:bottom-[45%]"
        priority
        sizes="max(100vw, 130vh)"
      />
    </div>
    <div
      class="hero-words mid:flex-row mid:items-end mid:justify-between mid:pb-8 relative z-[1] flex flex-col gap-6 px-[var(--gut)] pt-28 pb-4"
    >
      <h1
        :id="headingId"
        class="text-poster min-w-0"
        :style="longWord(heading)"
        :class="!heading && 'sr-only'"
      >
        {{ heading || t('pages.home') }}
      </h1>
      <LinkButtons :buttons="data.buttons" class="shrink-0" />
    </div>
    <EditorPlaceholder
      v-if="editing && !heading"
      :label="t('hero.hintLabel')"
      :help="t('hero.hintHelp')"
      class="relative"
    />
  </Section>
</template>
