<script setup lang="ts">
/** The name of a page in the largest letters of the theme. */
import { computed } from 'vue';
import { EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { pageName } from '../../app/composables/useThemeLinks';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'page-title'> }>();
const { data } = useBlockData(props, 'page-title');
const { t } = useI18n();
const editing = useEditing();
const { route } = useStorefront();
const heading = computed(() => {
  if (authorText(data.value.heading) !== '') return data.value.heading;
  const page = pageName(route.path ?? '');
  return page === undefined ? '' : t(page);
});
</script>

<template>
  <Section v-if="heading" as="header" spacing="none" class="page-head">
    <h1 class="text-poster" :style="longWord(heading)">{{ heading }}</h1>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('pageTitle.hintLabel')"
    :help="t('pageTitle.hintHelp')"
  />
</template>
