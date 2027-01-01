<script setup lang="ts">
/**
 * When guests arrive, leave and eat. The hours are written once, in the block that says `own`; the
 * same block elsewhere reads them from there.
 */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { usePublishedPages } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'stay-facts'> }>();
const { data } = useBlockData(props, 'stay-facts');
const { t } = useI18n();
const editing = useEditing();
const headingId = `stay-facts-${useUiId()}`;

const fromPage = computed(() => data.value.source === 'contact-page');
const { items: pages } = usePublishedPages<Partial<EldraBlockData['stay-facts']>>({
  block: 'stay-facts',
  where: { source: 'own' },
  fields: ['items'],
  limit: 1,
});
const facts = computed(() =>
  ((fromPage.value ? pages.value[0]?.data.items : data.value.items) ?? []).filter(
    ({ label, value }) => authorText(label) !== '' && authorText(value) !== ''
  )
);
</script>

<template>
  <Section v-if="facts.length > 0 || editing" spacing="none" :labelled-by="headingId">
    <Container width="wide" class="@mid:pt-30 pt-18">
      <h2 :id="headingId" class="sr-only">{{ t('facts.heading') }}</h2>
      <EditorPlaceholder
        v-if="facts.length === 0"
        inline
        :label="t('editor.hours')"
        :help="fromPage ? t('editor.hoursHelp') : undefined"
      />
      <dl v-else class="@mid:gap-8 @big:grid-cols-4 grid grid-cols-2 gap-x-4 gap-y-7">
        <div v-for="(fact, index) in facts" :key="index">
          <dt class="text-muted">{{ fact.label }}</dt>
          <dd class="text-figure @mid:text-[2rem] mt-1.5 text-[1.625rem]">{{ fact.value }}</dd>
        </div>
      </dl>
    </Container>
  </Section>
</template>
