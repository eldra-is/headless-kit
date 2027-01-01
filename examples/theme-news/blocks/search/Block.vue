<script setup lang="ts">
/**
 * The search page: the site's own newest articles, searched in the browser (`app/news/search.ts`). The
 * platform's search finds a page by its title only, so it is asked just for what is older than those.
 */
import { computed, inject, onMounted, ref, watch } from 'vue';
import { Container, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import MarkedText from '../../app/components/news/MarkedText.vue';
import SearchField from '../../app/components/news/SearchField.vue';
import StoryRow from '../../app/components/news/StoryRow.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useListPages, useThisPage } from '../../app/composables/useNews';
import { useSearch } from '../../app/composables/useSearch';
import { useUiId } from '../../app/composables/useUiId';
import { ARCHIVE_KEY } from '../../app/news/keys';
import { SEARCH_PATH } from '../../app/utils/links';
import OlderStories from './parts/OlderStories.vue';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'search'> }>();
const { data } = useBlockData(props, 'search');
const { t } = useI18n();
const page = useThisPage();
const pages = useListPages();
const archive = inject(ARCHIVE_KEY, null);
const latestId = `latest-${useUiId()}`;

const field = ref('');
/** What is searched for, which the built page does not know: it is in the address. */
const query = ref('');
const { stories, found, hasOlder, pending, countOf } = useSearch(query);
const older = ref<Array<{ title: string; path: string }>>([]);

onMounted(() => {
  watch(
    () => page.query,
    (asked) => {
      field.value = asked;
      query.value = asked.trim();
    },
    { immediate: true }
  );
});
watch([query, hasOlder], async ([asked, hasMore]) => {
  older.value = [];
  if (asked === '' || !hasMore) return;
  const answer = (await archive?.older(asked).catch(() => [])) ?? [];
  if (asked !== query.value) return;
  const shown = new Set(stories.value.map(({ path }) => path));
  older.value = answer.filter(({ path }) => !shown.has(path));
});

function onSubmit(event: Event): void {
  event.preventDefault();
  const asked = field.value.trim();
  query.value = asked;
  const address = new URL(window.location.href);
  address.search = asked === '' ? '' : `?q=${encodeURIComponent(asked)}`;
  // The router keeps its own state in the entry, so the entry keeps it too.
  window.history.replaceState(window.history.state, '', address);
}

const count = computed(() => found.value.length + older.value.length);
const isEmpty = computed(() => query.value !== '' && count.value === 0 && !pending.value);
const title = computed(() => {
  if (query.value === '') return authorText(data.value.heading) || t('search.idleTitle');
  return t(isEmpty.value ? 'search.none' : 'search.title', { query: query.value });
});
const status = computed(() => {
  if (query.value === '' || pending.value) return '';
  return isEmpty.value ? t('search.noneHelp') : countOf(count.value);
});
const latest = computed(() =>
  query.value === '' || isEmpty.value ? stories.value.slice(0, 3) : []
);
</script>

<template>
  <Section spacing="none">
    <Container width="content" class="mid:pb-28 pb-18">
      <h1 class="type-view mid:pt-9 mid:pb-7 pt-5 pb-5">{{ title }}</h1>
      <SearchField
        v-model="field"
        role="search"
        :action="pages.search.value ?? SEARCH_PATH"
        @submit="onSubmit"
      />
      <p role="status" class="text-muted mt-7 mb-2 min-h-6">{{ status }}</p>

      <ul v-if="found.length > 0">
        <StoryRow v-for="story in found" :key="story.id" :story="story" level="h2">
          <MarkedText :text="story.headline" :query="query" />
        </StoryRow>
      </ul>
      <OlderStories v-if="older.length > 0" :pages="older" :query="query" />

      <section v-if="latest.length > 0" :aria-labelledby="latestId" class="mt-14">
        <h2 :id="latestId" class="type-section">{{ t('front.latest') }}</h2>
        <ul>
          <StoryRow
            v-for="story in latest"
            :key="story.id"
            :story="{ ...story, image: null }"
            level="h3"
          />
        </ul>
      </section>
    </Container>
  </Section>
</template>
