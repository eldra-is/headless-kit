<script setup lang="ts">
/** The telephone number and the address to write to, and how to get here. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { mailHref, phoneHref } from '../../app/utils/contact';
import { safeHref } from '../../app/utils/links';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'find-us'> }>();
const { data } = useBlockData(props, 'find-us');
const { t } = useI18n();
const editing = useEditing();
const uid = useUiId();
const contactId = `find-us-contact-${uid}`;
const headingId = `find-us-${uid}`;

const phone = computed(() => authorText(data.value.phone));
const email = computed(() => authorText(data.value.email));
const heading = computed(() => authorText(data.value.heading));
const mapLabel = computed(() => authorText(data.value.mapLabel));
const mapHref = computed(() => safeHref(data.value.mapHref));
const routes = computed(() =>
  (data.value.routes ?? []).filter(({ name }) => authorText(name) !== '')
);
const CONTACT_LINK =
  'font-heading min-h-11 wrap-anywhere font-normal [&>span]:whitespace-normal text-[min(1.875rem,8cqw)] leading-[1.3] @big:text-[2.5rem]';
</script>

<template>
  <Section v-if="phone || email || heading || editing" spacing="none">
    <Container width="wide">
      <section v-if="phone || email" :aria-labelledby="contactId" class="part">
        <h2 :id="contactId" class="sr-only">{{ t('contact.heading') }}</h2>
        <div class="@mid:grid-cols-2 grid grid-cols-1 gap-2">
          <p v-if="phone">
            <Link
              :href="phoneHref(phone)"
              variant="standalone"
              :underline="false"
              :class="CONTACT_LINK"
              >{{ phone }}</Link
            >
          </p>
          <p v-if="email">
            <Link
              :href="mailHref(email)"
              variant="standalone"
              :underline="false"
              :class="CONTACT_LINK"
              >{{ email }}</Link
            >
          </p>
        </div>
      </section>

      <section
        v-if="heading || editing"
        id="leidir"
        :aria-labelledby="heading ? headingId : undefined"
        class="part"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 v-if="heading" :id="headingId" :style="longWord(heading)" class="text-h2 min-w-0">
            {{ heading }}
          </h2>
          <EditorPlaceholder v-else inline :label="t('editor.heading')" />
          <Link v-if="mapHref && mapLabel" :href="mapHref" variant="standalone" class="text-link">{{
            mapLabel
          }}</Link>
        </div>
        <div
          v-if="routes.length > 0"
          class="@mid:grid-cols-3 mt-7 grid grid-cols-1 gap-x-2 gap-y-6"
        >
          <article
            v-for="(route, index) in routes"
            :key="index"
            class="border-border border-t pt-4.5 pr-6"
          >
            <h3 class="text-h3 mb-1">{{ route.name }}</h3>
            <p v-if="authorText(route.time)" class="font-semibold">{{ route.time }}</p>
            <p v-if="authorText(route.text)" class="text-muted mt-2">{{ route.text }}</p>
          </article>
        </div>
        <EditorPlaceholder v-else-if="editing" inline class="mt-7" :label="t('editor.items')" />
      </section>
    </Container>
  </Section>
</template>
