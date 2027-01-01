<script setup lang="ts">
/** Where the shop is, when it is open, and how to reach it. */
import { computed } from 'vue';
import { Button, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { authorText } from '../../app/utils/authorText';
import { safeHref } from '../../app/utils/links';
import { plainText } from '../../app/utils/plainText';

const MAX_ROWS = 9;

const props = defineProps<{ entry: EldraBlockEntry<'shop-info'> }>();
const { data } = useBlockData(props, 'shop-info');
const { t } = useI18n();
const editing = useEditing();

const hours = computed(() =>
  (data.value.hours ?? []).slice(0, MAX_ROWS).filter(({ days }) => authorText(days))
);
const map = computed(() => safeHref(plainText(data.value.mapLink)));
const contacts = computed(() => {
  const phone = plainText(data.value.phone);
  const email = plainText(data.value.email);
  return [
    ...(phone ? [{ href: `tel:${phone.replace(/[^\d+]/g, '')}`, label: phone }] : []),
    ...(email ? [{ href: `mailto:${email}`, label: email }] : []),
  ];
});
const isEmpty = computed(
  () => !authorText(data.value.address) && hours.value.length + contacts.value.length === 0
);
const LINK = 'inline-flex min-h-8 items-center underlined [overflow-wrap:anywhere]';
</script>

<template>
  <Section v-if="!isEmpty" spacing="none">
    <div
      class="mid:grid-cols-2 wide:grid-cols-3 mid:pb-28 grid gap-x-8 gap-y-12 px-[var(--gut)] pt-[var(--part)] pb-18"
    >
      <section v-if="data.address">
        <h2 class="text-h2 mb-6 whitespace-pre-line">{{ data.address }}</h2>
        <Button v-if="map" variant="primary" :href="map" class="underline-hover px-7">{{
          t('shop.map')
        }}</Button>
      </section>
      <section v-if="hours.length > 0">
        <h2 class="text-h2 mb-6">{{ t('shop.hours') }}</h2>
        <dl>
          <div
            v-for="(row, index) in hours"
            :key="index"
            class="flex max-w-80 flex-wrap justify-between gap-x-4 py-1"
          >
            <dt>{{ row.days }}</dt>
            <dd>{{ plainText(row.time) ? row.time : t('shop.closed') }}</dd>
          </div>
        </dl>
      </section>
      <section v-if="contacts.length > 0">
        <h2 class="text-h2 mb-6">{{ t('footer.contact') }}</h2>
        <p v-for="contact in contacts" :key="contact.href">
          <Link :href="contact.href" :class="LINK">{{ contact.label }}</Link>
        </p>
      </section>
    </div>
  </Section>
  <EditorPlaceholder v-else-if="editing" :label="t('shop.hintLabel')" :help="t('shop.hintHelp')" />
</template>
