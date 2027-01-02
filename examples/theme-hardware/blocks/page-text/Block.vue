<script setup lang="ts">
/** The name of a page and its text. Until the text is written it says so, in the visitor's language. */
import { computed, ref } from 'vue';
import { Button, Container, Section } from '@eldrajs/ui';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { longWord } from '../../app/utils/longWord';

const PAGES = {
  contact: { name: 'pages.contact', text: 'pageText.contact' },
  delivery: { name: 'pages.delivery', text: 'pageText.unwritten' },
  terms: { name: 'pages.terms', text: 'pageText.unwritten' },
  privacy: { name: 'pages.privacy', text: 'pageText.unwritten' },
  'order-status': { name: 'pages.orderStatus', text: 'pageText.orderStatus' },
} as const;

const props = defineProps<{ entry: EldraBlockEntry<'page-text'> }>();
const { data, entryId } = useBlockData(props, 'page-text');
const { t } = useI18n();
const headingId = `page-text-${useUiId()}`;

const pageId = computed(() => data.value.page ?? 'contact');
const page = computed(() => PAGES[pageId.value]);
const { themeLink } = useThemeLinks();
/** Where to go while the page has no text: to the orders, or to where the shop answers. */
const button = computed(() => {
  if (pageId.value === 'contact') return null;
  if (pageId.value === 'order-status') return themeLink({ kind: 'url', url: '/account-orders' });
  const ask = themeLink(data.value.askLink);
  return ask && { ...ask, label: ask.label || t('pages.contact') };
});
/** The form under it stands in a narrow column, and its heading stands over it. */
const isForm = computed(() => pageId.value === 'contact');
const hasBody = computed(() => (data.value.body?.content ?? []).length > 0);
const root = ref<HTMLElement | null>(null);
useRichTextScrollRegions(root, (caption) => caption ?? t('richTextBlock.richTextTableLabel'));
</script>

<template>
  <Section
    as="section"
    spacing="none"
    :labelled-by="headingId"
    :class="isForm ? 'pb-8' : 'pb-[var(--eldra-section-md)]'"
  >
    <Container :width="isForm ? 'narrow' : 'wide'" :class="isForm && 'mid:px-0'">
      <h1
        :id="headingId"
        class="text-h1 word-room break-words"
        :style="longWord(data.heading || t(page.name))"
      >
        <span>{{ data.heading || t(page.name) }}</span>
      </h1>
      <div ref="root" class="mt-6 max-w-[40rem] text-lg">
        <EldraRichText
          v-if="hasBody"
          class="prose-eldra"
          :entry-id="entryId"
          field="body"
          :doc="data.body"
          api-id="page-text"
          :min-heading-level="2"
        />
        <template v-else>
          <p>{{ t(page.text) }}</p>
          <Button
            v-if="button"
            variant="primary"
            size="lg"
            :href="button.href"
            :as="button.as"
            class="mt-7"
            >{{ button.label }}</Button
          >
        </template>
      </div>
    </Container>
  </Section>
</template>
