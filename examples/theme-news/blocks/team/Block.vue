<script setup lang="ts">
/** The people of the newsroom, two in a row: a small picture or their initials, and how to reach them. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { DEFAULT_IMAGE_FRAMING } from '@eldrajs/theme-vue';
import MoreLink from '../../app/components/news/MoreLink.vue';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { plainText } from '../../app/utils/plainText';

const props = defineProps<{ entry: EldraBlockEntry<'team'> }>();
const { data, entryId } = useBlockData(props, 'team');
const { t } = useI18n();
const editing = useEditing();
const headingId = `team-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));

/** The first letters of the first and the last name. */
function initials(name: string): string {
  const names = name.split(/\s+/).filter(Boolean);
  const ends = names.length > 1 ? [names[0]!, names.at(-1)!] : names;
  return ends.map((part) => [...part][0]!.toUpperCase()).join('');
}

const people = computed(() =>
  (data.value.people ?? []).flatMap((person, row) => {
    const name = authorText(person.name);
    return name === ''
      ? []
      : [
          {
            ...person,
            row,
            name,
            initials: initials(plainText(name)),
            role: authorText(person.role),
            email: authorText(person.email),
          },
        ];
  })
);
</script>

<template>
  <Section v-if="people.length > 0" spacing="none" :labelled-by="heading ? headingId : undefined">
    <Container width="wide" class="mid:pb-26 pb-18">
      <h2 v-if="heading" :id="headingId" class="type-section mid:mb-8 mb-5.5">
        {{ heading }}
      </h2>
      <ul class="mid:grid-cols-2 mid:gap-x-6 mid:gap-y-10 grid grid-cols-1 gap-5">
        <li
          v-for="person in people"
          :key="person.row"
          class="mid:grid-cols-[148px_minmax(0,1fr)] mid:gap-6 grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4"
        >
          <UiImage
            v-if="person.photo?.url"
            :src="person.photo.url"
            alt=""
            :framing="person.photo.framing ?? DEFAULT_IMAGE_FRAMING"
            :entry-id="entryId"
            :field-path="`people.${person.row}.photo`"
            sizes="(min-width: 801px) 148px, 96px"
            :classes="{ frame: 'bg-surface aspect-square rounded-lg' }"
          />
          <div
            v-else
            aria-hidden="true"
            class="bg-surface text-primary font-heading mid:text-[2.75rem] grid aspect-square place-items-center rounded-lg text-[2rem] leading-none font-bold tracking-[-0.04em]"
          >
            {{ person.initials }}
          </div>
          <div>
            <component :is="heading ? 'h3' : 'h2'" class="type-person">{{ person.name }}</component>
            <p v-if="person.role" class="text-muted mt-0.5">{{ person.role }}</p>
            <MoreLink
              v-if="person.email"
              :href="`mailto:${plainText(person.email)}`"
              class="mid:text-base text-[0.9375rem] font-medium wrap-anywhere"
              >{{ person.email }}</MoreLink
            >
          </div>
        </li>
      </ul>
    </Container>
  </Section>
  <EditorPlaceholder v-else-if="editing" :label="t('team.hint')" />
</template>
