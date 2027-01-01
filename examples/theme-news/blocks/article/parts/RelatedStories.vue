<script setup lang="ts">
/** What to read next: more of the same kind, and nothing at all when there is none. */
import { computed } from 'vue';
import { Container } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import OpinionCard from '../../../app/components/news/OpinionCard.vue';
import PersonTile from '../../../app/components/news/PersonTile.vue';
import SectionBar from '../../../app/components/news/SectionBar.vue';
import StoryTile from '../../../app/components/news/StoryTile.vue';
import { useListPages, useStories } from '../../../app/composables/useNews';
import { useUiId } from '../../../app/composables/useUiId';
import { pickRelated } from '../../../app/news/pickRelated';
import { NEWS_SECTIONS, type Section } from '../../../app/news/sections';

const props = defineProps<{ section: Section | null }>();
const { t } = useI18n();
const pages = useListPages();
const id = `related-${useUiId()}`;

const kind = computed(() =>
  props.section === 'opinion' || props.section === 'people' ? props.section : 'news'
);
const same = useStories(() => ({
  where: { section: props.section ?? NEWS_SECTIONS },
  limit: kind.value === 'opinion' ? 2 : 8,
  excludeCurrent: true,
}));
const news = useStories(() => ({
  where: { section: NEWS_SECTIONS },
  // An opinion and an interview are followed by their own kind alone.
  limit: kind.value === 'news' ? 12 : 0,
  excludeCurrent: true,
}));
const withPicture = computed(() => same.stories.value.filter(({ image }) => image !== null));
const related = computed(() => {
  if (kind.value === 'opinion') return same.stories.value;
  if (kind.value === 'people') return withPicture.value.slice(0, 4);
  return pickRelated(same.stories.value, news.stories.value);
});
</script>

<template>
  <section
    v-if="related.length > 0"
    :aria-labelledby="id"
    :class="
      kind === 'people'
        ? 'people-band bg-surface mid:mt-28 mid:pt-20 mid:pb-22 mt-18 pt-14 pb-15'
        : 'mid:pt-26 mid:pb-28 pt-18 pb-18'
    "
  >
    <Container width="wide">
      <SectionBar
        v-if="kind === 'opinion'"
        :id="id"
        :heading="t('article.moreOpinion')"
        :more-label="t('front.allOpinion')"
        :more-href="pages.ofSection('opinion')"
      />
      <SectionBar
        v-else-if="kind === 'people'"
        :id="id"
        :heading="t('article.morePeople')"
        :more-label="t('front.allPeople')"
        :more-href="pages.ofSection('people')"
      />
      <SectionBar v-else :id="id" :heading="t('article.more')" />

      <div v-if="kind === 'opinion'" class="mid:grid-cols-2 mid:gap-6 grid grid-cols-1 gap-3.5">
        <OpinionCard v-for="story in related" :key="story.id" :story="story" level="h3" />
      </div>
      <div
        v-else-if="kind === 'people'"
        class="people-tiles mid:gap-x-6 mid:gap-y-10 mid:grid-cols-2 broad:grid-cols-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-3.5 gap-y-8"
      >
        <PersonTile v-for="story in related" :key="story.id" :story="story" level="h3" />
      </div>
      <div v-else class="mid:grid-cols-3 mid:gap-6 grid grid-cols-1 gap-11">
        <StoryTile v-for="story in related" :key="story.id" :story="story" level="h3" />
      </div>
    </Container>
  </section>
  <div v-else class="mid:h-28 h-18" />
</template>
