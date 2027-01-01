<script setup lang="ts">
/** The name of a page and its text. Until the text is written it says so, in the visitor's language. */
import { computed, ref } from 'vue';
import { Button, Container, Section } from '@eldrajs/ui';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useUiId } from '../../app/composables/useUiId';
import { longWord } from '../../app/utils/longWord';

const PAGES = {
  contact: { name: 'pages.contact', text: 'pageText.contact', href: null },
  delivery: { name: 'pages.delivery', text: 'pageText.unwritten', href: '/contact' },
  terms: { name: 'pages.terms', text: 'pageText.unwritten', href: '/contact' },
  privacy: { name: 'pages.privacy', text: 'pageText.unwritten', href: '/contact' },
  'order-status': {
    name: 'pages.orderStatus',
    text: 'pageText.orderStatus',
    href: '/account-orders',
  },
} as const;

const props = defineProps<{ entry: EldraBlockEntry<'page-text'> }>();
const { data, entryId } = useBlockData(props, 'page-text');
const { t } = useI18n();
const headingId = `page-text-${useUiId()}`;

const page = computed(() => PAGES[data.value.page ?? 'contact']);
/** The form under it stands in a narrow column, and its heading stands over it. */
const isForm = computed(() => data.value.page === 'contact');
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
            v-if="page.href"
            variant="primary"
            size="lg"
            :href="page.href"
            :as="EldraRouterLink"
            class="mt-7"
            >{{ page.href === '/contact' ? t('pages.contact') : t('pages.orders') }}</Button
          >
        </template>
      </div>
    </Container>
  </Section>
</template>
