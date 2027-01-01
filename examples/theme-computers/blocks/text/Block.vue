<script setup lang="ts">
/** A heading, a formatted text and a link: the plainest block there is, to start one of your own from. */
import { computed, ref } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { EldraRichText, useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useRichTextScrollRegions } from '../../app/composables/useRichTextScrollRegions';
import { useUiId } from '../../app/composables/useUiId';
import { isInternalHref } from '../../app/utils/links';

const props = defineProps<{ entry: EldraBlockEntry<'text'> }>();
const { data, entryId } = useBlockData(props, 'text');
const editing = useEditing();
const { t } = useI18n();
const headingId = `text-heading-${useUiId()}`;

const heading = computed(() => (data.value.heading ?? '').trim());
const isPageTitle = computed(() => data.value.level === 'page-title');
const hasBody = computed(() => (data.value.body?.content ?? []).length > 0);
const resolveLink = useEldraLink();
const link = computed(() => resolveLink(data.value.link));
const visible = computed(() => heading.value !== '' || hasBody.value || editing.value);

const root = ref<HTMLElement | null>(null);
useRichTextScrollRegions(root, (caption) => caption ?? t('richTextBlock.richTextTableLabel'));
</script>

<template>
  <Section v-if="visible" spacing="md" :labelled-by="heading ? headingId : undefined">
    <Container width="narrow">
      <div ref="root" class="flex flex-col gap-5">
        <component
          :is="isPageTitle ? 'h1' : 'h2'"
          v-if="heading"
          :id="headingId"
          :class="isPageTitle ? 'text-h1' : 'text-h2'"
        >
          {{ heading }}
        </component>
        <EditorPlaceholder
          v-else-if="editing"
          inline
          :label="t('richTextBlock.headingHintLabel')"
          :help="t('richTextBlock.headingHintHelp')"
        />
        <EldraRichText
          v-if="hasBody"
          class="prose-eldra"
          :entry-id="entryId"
          field="body"
          :doc="data.body"
          api-id="text"
          :min-heading-level="isPageTitle ? 2 : 3"
        />
        <p v-if="link?.href && link.label">
          <Link :href="link.href" :as="isInternalHref(link.href) ? EldraRouterLink : undefined">{{
            link.label
          }}</Link>
        </p>
      </div>
    </Container>
  </Section>
</template>
