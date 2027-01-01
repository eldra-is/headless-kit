<script setup lang="ts">
/** A heading and the text under it. One of the shop's own subjects (delivery, returns, terms) has its name in
 *  every language and an address of its own on the page. */
import { computed, ref } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useUiId } from '../../app/composables/useUiId';
import { longWord } from '../../app/utils/longWord';

/** The subjects that are the title of a page, and those that are a part of one. */
const TITLES: Partial<Record<string, MessageKey>> = {
  help: 'pages.help',
  terms: 'pages.terms',
  privacy: 'pages.privacy',
};
const PARTS: Partial<Record<string, MessageKey>> = {
  delivery: 'pages.delivery',
  returns: 'pages.returns',
  warranty: 'pages.warranty',
};

const props = defineProps<{ entry: EldraBlockEntry<'rich-text'> }>();
const { data, entryId } = useBlockData(props, 'rich-text');
const editing = useEditing();
const { t } = useI18n();
const headingId = `rich-text-${useUiId()}`;

const topic = computed<string>(() => data.value.topic ?? 'none');
const isTitle = computed(() => topic.value in TITLES);
const name = computed(() => TITLES[topic.value] ?? PARTS[topic.value]);
const heading = computed(
  () => data.value.heading || (name.value === undefined ? '' : t(name.value))
);
const hasBody = computed(() => (data.value.body?.content ?? []).length > 0);
/** A page that is only a title has its text in the blocks under it. */
const isUnwritten = computed(
  () => !hasBody.value && name.value !== undefined && topic.value !== 'help'
);

const { themeLink } = useThemeLinks();
const ask = computed(() => themeLink(data.value.askLink));

const root = ref<HTMLElement | null>(null);
useRichTextScrollRegions(root, (caption) => caption ?? t('richTextBlock.richTextTableLabel'));
</script>

<template>
  <Section
    v-if="heading || hasBody"
    :id="topic in PARTS ? topic : undefined"
    as="section"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
    class="text-part scroll-mt-4"
  >
    <Container width="narrow" :class="isTitle ? 'mid:pt-9 pt-5' : 'pt-9'">
      <component
        :is="isTitle ? 'h1' : 'h2'"
        v-if="heading"
        :id="headingId"
        class="word-room break-words"
        :class="isTitle ? 'text-h1' : 'text-[1.75rem] leading-[1.1] font-bold'"
        :style="longWord(heading)"
        ><span>{{ heading }}</span></component
      >
      <div ref="root" :class="isTitle ? 'mt-7' : 'mt-3'">
        <EldraRichText
          v-if="hasBody"
          class="prose-eldra"
          :entry-id="entryId"
          field="body"
          :doc="data.body"
          api-id="rich-text"
          :min-heading-level="isTitle ? 2 : 3"
        />
        <p v-else-if="isUnwritten">
          {{ t('richTextBlock.unwritten') }}
          <Link v-if="ask" :href="ask.href" :as="ask.as" class="underline underline-offset-4">{{
            t('richTextBlock.ask')
          }}</Link>
        </p>
      </div>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('richTextBlock.bodyHintLabel')"
    :help="t('richTextBlock.bodyHintHelp')"
  />
</template>

<style>
/* Texts under each other are one page: only the last of them has the gap a section has. */
.text-part {
  padding-bottom: var(--eldra-section-md);
}
.text-part:has(+ .text-part),
div:has(+ div > .text-part) > .text-part {
  padding-bottom: 0;
}
</style>
