<script setup lang="ts">
/**
 * The front page. It chooses its stories itself from the published articles (`app/news/pickFront.ts`):
 * an editor makes one the lead on the article, and has nothing to keep up here.
 */
import { computed } from 'vue';
import { Container, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import MoreLink from '../../app/components/news/MoreLink.vue';
import OpinionCard from '../../app/components/news/OpinionCard.vue';
import PersonTile from '../../app/components/news/PersonTile.vue';
import SectionBar from '../../app/components/news/SectionBar.vue';
import StoryLink from '../../app/components/news/StoryLink.vue';
import StoryMeta from '../../app/components/news/StoryMeta.vue';
import StoryTile from '../../app/components/news/StoryTile.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useListPages, useStories, useThisPage } from '../../app/composables/useNews';
import { useUiId } from '../../app/composables/useUiId';
import { pickFront } from '../../app/news/pickFront';
import { NEWS_SECTIONS } from '../../app/news/sections';
import LeadStory from './parts/LeadStory.vue';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'front-page'> }>();
const { data } = useBlockData(props, 'front-page');
const { t } = useI18n();
const pages = useListPages();
const page = useThisPage();
const uid = useUiId();

const lead = useStories({ where: { front: 'lead' }, limit: 1 });
const news = useStories({ where: { section: NEWS_SECTIONS }, limit: 24 });
const people = useStories({ where: { section: 'people' }, limit: 6 });
const opinion = useStories({ where: { section: 'opinion' }, limit: 4 });

const front = computed(() =>
  pickFront(
    {
      lead: lead.stories.value,
      news: news.stories.value,
      people: people.stories.value,
      opinion: opinion.stories.value,
    },
    { people: data.value.showPeople !== false, opinion: data.value.showOpinion !== false }
  )
);
const fewColumns = computed(
  () => ({ 1: '', 3: 'mid:grid-cols-3' })[front.value.few.length] ?? 'mid:grid-cols-2'
);
</script>

<template>
  <Section spacing="none">
    <h1 class="sr-only">
      {{ page.siteName ? t('front.title', { brand: page.siteName }) : t('front.allNews') }}
    </h1>

    <Container width="wide" class="front-top part-end">
      <LeadStory v-if="front.lead" :story="front.lead" />
      <div
        v-else
        class="lead-panel bg-surface mid:min-h-130 mid:p-14 flex min-h-100 flex-col justify-end rounded-lg px-6 py-7"
      >
        <h2 class="type-panel max-w-[11em]">{{ t('front.emptyTitle') }}</h2>
        <p class="text-stand mid:mt-5 mt-3 max-w-[28em]">{{ t('front.emptyText') }}</p>
      </div>

      <div
        v-if="front.few.length > 0"
        class="mid:mt-6 mid:gap-6 mt-3.5 grid grid-cols-1 gap-3.5"
        :class="fewColumns"
      >
        <StoryTile v-for="story in front.few" :key="story.id" :story="story" large outlined />
      </div>

      <div
        v-if="front.tiles.length + front.latest.length > 0"
        class="front-tiles mid:mt-22 mid:grid-cols-3 mid:gap-6 mt-14 grid grid-cols-1 gap-12"
      >
        <StoryTile v-for="story in front.tiles" :key="story.id" :story="story" />
        <section
          v-if="front.latest.length > 0"
          :aria-labelledby="`latest-${uid}`"
          class="front-latest mid:pl-6"
        >
          <h2 :id="`latest-${uid}`" class="type-tile">
            {{ authorText(data.latestHeading) || t('front.latest') }}
          </h2>
          <ul>
            <li
              v-for="story in front.latest"
              :key="story.id"
              class="border-border relative py-5 not-first:border-t"
            >
              <StoryMeta :story="story" when="recent" />
              <h3 class="type-latest mt-0.75">
                <StoryLink :to="story.path">{{ story.headline }}</StoryLink>
              </h3>
            </li>
          </ul>
          <MoreLink v-if="pages.allNews.value" :href="pages.allNews.value">{{
            t('front.allNews')
          }}</MoreLink>
        </section>
      </div>
    </Container>

    <section
      v-if="front.people.length > 0"
      :aria-labelledby="`people-${uid}`"
      class="people-band bg-surface mid:mb-28 mid:pt-20 mid:pb-22 mb-18 pt-14 pb-15"
    >
      <Container width="wide">
        <SectionBar
          :id="`people-${uid}`"
          :heading="authorText(data.peopleHeading) || t('section.people')"
          :more-label="t('front.allPeople')"
          :more-href="pages.ofSection('people')"
        />
        <div
          class="people-tiles mid:gap-x-6 mid:gap-y-10 mid:grid-cols-2 broad:grid-cols-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-3.5 gap-y-8"
        >
          <PersonTile v-for="story in front.people" :key="story.id" :story="story" level="h3" />
        </div>
      </Container>
    </section>

    <Container v-if="front.large.length > 0" width="wide" class="part-end">
      <div class="front-large mid:grid-cols-2 mid:gap-6 grid grid-cols-1 gap-12">
        <StoryTile v-for="story in front.large" :key="story.id" :story="story" large />
      </div>
    </Container>

    <Container v-if="front.opinion.length > 0" width="wide" class="part-end">
      <section :aria-labelledby="`opinion-${uid}`">
        <SectionBar
          :id="`opinion-${uid}`"
          :heading="authorText(data.opinionHeading) || t('section.opinion')"
          :more-label="t('front.allOpinion')"
          :more-href="pages.ofSection('opinion')"
        />
        <div
          class="mid:gap-6 grid grid-cols-1 gap-3.5"
          :class="front.opinion.length > 1 && 'mid:grid-cols-2'"
        >
          <OpinionCard
            v-for="(story, index) in front.opinion"
            :key="story.id"
            :story="story"
            level="h3"
            :dark="index === 0"
          />
        </div>
      </section>
    </Container>
  </Section>
</template>
