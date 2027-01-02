<script setup lang="ts">
/**
 * A page of stories, newest first, made from the published articles: of one section, of all news by
 * the day, the interviews, or the opinions.
 */
import { computed, ref } from 'vue';
import { Button, Container, Section, VisuallyHidden } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import OpinionCard from '../../app/components/news/OpinionCard.vue';
import PersonTile from '../../app/components/news/PersonTile.vue';
import StoryTile from '../../app/components/news/StoryTile.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useListPages, useSectionName, useStories } from '../../app/composables/useNews';
import { useShowMore } from '../../app/composables/useShowMore';
import { NEWS_SECTIONS, toSection } from '../../app/news/sections';
import { isSingular } from '../../app/news/plural';
import EmptyList from './parts/EmptyList.vue';
import FirstStory from './parts/FirstStory.vue';
import StoriesByDay from './parts/StoriesByDay.vue';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'story-list'> }>();
const { data } = useBlockData(props, 'story-list');
const { t, locale } = useI18n();
const sectionName = useSectionName();
const pages = useListPages();
const locales = useEldraLocale();

const variant = computed(() => data.value.variant ?? 'section');
const section = computed(() => toSection(data.value.section));
const heading = computed(
  () => authorText(data.value.heading) || sectionName(section.value) || t('front.allNews')
);
const { stories, total, pending } = useStories(() => ({
  where: { section: section.value ?? NEWS_SECTIONS },
  limit: 60,
}));

/** The newest story with a picture stands large over the rest, where the page has such a place. */
const first = computed(() =>
  variant.value === 'section' || variant.value === 'people'
    ? (stories.value.find(({ image }) => image !== null) ?? null)
    : null
);
const rest = computed(() => stories.value.filter((story) => story !== first.value));
const list = ref<HTMLElement | null>(null);
const { visible, hasMore, added, showMore } = useShowMore(
  rest,
  () => Number(data.value.perStep ?? 12),
  list
);
const searchOlder = computed(() =>
  !hasMore.value && total.value > stories.value.length ? pages.search.value : null
);
const addedText = computed(() =>
  added.value === 0
    ? ''
    : t(isSingular(added.value, locale.value) ? 'list.addedOne' : 'list.added', {
        count: added.value,
      })
);
</script>

<template>
  <Section
    spacing="none"
    :background="variant === 'people' ? 'surface' : 'none'"
    :class="{ 'people-list': variant === 'people' }"
  >
    <Container
      :width="variant === 'by-day' ? 'content' : 'wide'"
      :class="variant === 'people' ? 'mid:pb-26 pb-18' : 'part-end'"
    >
      <h1 class="type-title mid:pt-9 mid:pb-10 pt-5 pb-6">{{ heading }}</h1>

      <EmptyList v-if="stories.length === 0 && !pending" :all-news="pages.allNews.value" />
      <FirstStory v-if="first" :story="first" :upright="variant === 'people'" />

      <div ref="list">
        <StoriesByDay v-if="variant === 'by-day'" :stories="visible" />
        <div
          v-else-if="variant === 'people'"
          class="people-tiles mid:mt-22 mid:grid-cols-3 mid:gap-x-6 mid:gap-y-16 mt-14 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-3.5 gap-y-9"
        >
          <PersonTile
            v-for="story in visible"
            :key="story.id"
            :story="story"
            level="h2"
            large
            data-story
          />
        </div>
        <div
          v-else-if="variant === 'opinion'"
          class="mid:grid-cols-2 mid:gap-6 grid grid-cols-1 gap-3.5"
        >
          <OpinionCard
            v-for="(story, index) in visible"
            :key="story.id"
            :story="story"
            level="h2"
            :dark="index === 0"
            data-story
          />
        </div>
        <div
          v-else
          class="list-tiles mid:grid-cols-3 mid:gap-x-6 mid:gap-y-14 grid grid-cols-1 gap-11"
        >
          <StoryTile
            v-for="story in visible"
            :key="story.id"
            :story="story"
            :section="section === null"
            data-story
          />
        </div>
      </div>

      <div v-if="hasMore || searchOlder" class="mid:mt-16 mt-12 text-center">
        <Button
          v-if="hasMore"
          variant="ghost"
          type="button"
          class="mid:w-auto text-text w-full px-7"
          :class="
            variant === 'people'
              ? 'bg-surface-strong hover:bg-surface-strong'
              : 'bg-surface hover:bg-surface-strong'
          "
          @click="showMore"
          >{{ t('list.showMore') }}</Button
        >
        <Button
          v-else
          :href="locales.path(searchOlder!)"
          :as="EldraRouterLink"
          variant="outline"
          class="mid:w-auto w-full px-7"
          >{{ t('search.label') }}</Button
        >
      </div>
      <VisuallyHidden as="p" role="status">{{ addedText }}</VisuallyHidden>
    </Container>
  </Section>
</template>
