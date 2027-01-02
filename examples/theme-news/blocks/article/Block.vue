<script setup lang="ts">
/**
 * An article. What it is decides how it looks, never the editor: an opinion stands on the dark panel,
 * an interview beside an upright picture, and a story with no picture on a pale panel.
 */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useNewsDate } from '../../app/composables/useNewsDate';
import { useCurrentPage } from '../../app/composables/useCurrentPage';
import { useUiId } from '../../app/composables/useUiId';
import { toSection } from '../../app/news/sections';
import { authorText } from '../../app/utils/authorText';
import { plainText } from '../../app/utils/plainText';
import ArticleBody from './parts/ArticleBody.vue';
import ArticleFacts from './parts/ArticleFacts.vue';
import ArticleNotes from './parts/ArticleNotes.vue';
import ArticlePicture from './parts/ArticlePicture.vue';
import Byline from './parts/Byline.vue';
import PictureText from './parts/PictureText.vue';
import RelatedStories from './parts/RelatedStories.vue';
import SectionLink from './parts/SectionLink.vue';

const props = defineProps<{ entry: EldraBlockEntry<'article'> }>();
const { data, entryId } = useBlockData(props, 'article');
const { t } = useI18n();
const page = useCurrentPage();
const editing = useEditing();
const date = useNewsDate();
const headlineId = `article-${useUiId()}`;

/** The page's title is the headline, so that an editor writes it once. */
const headline = computed(() => authorText(data.value.headline) || page.title);
const standfirst = computed(() => authorText(data.value.standfirst));
const section = computed(() => toSection(data.value.section));
const image = computed(() => (data.value.image?.url ? data.value.image : null));
const publishedAt = computed(() => plainText(data.value.publishedAt) || page.publishedAt);
const look = computed(() => {
  if (section.value === 'opinion') return 'opinion';
  if (image.value === null) return 'words';
  return section.value === 'people' ? 'person' : 'picture';
});
const caption = computed(() => authorText(data.value.imageCaption));
const author = computed(() => authorText(data.value.authorName));
const authorNote = computed(() => authorText(data.value.authorNote));
const correction = computed(() => authorText(data.value.correction));
const correctedAt = computed(() => plainText(data.value.correctedAt));
const credit = computed(() => authorText(data.value.imageCredit));
</script>

<template>
  <Section spacing="none">
    <article :aria-labelledby="headlineId">
      <Container width="wide">
        <header
          v-if="look === 'person'"
          class="person-top mid:grid-cols-2 mid:items-center mid:gap-x-10 mid:pr-10 broad:gap-x-18 grid grid-cols-1 gap-6"
        >
          <ArticlePicture
            :image="image!"
            :entry-id="entryId"
            priority
            sizes="(min-width: 801px) 564px, 100vw"
            class="aspect-4/5"
          />
          <div>
            <SectionLink :section="section" />
            <h1 :id="headlineId" class="type-beside mt-2.5">{{ headline }}</h1>
            <p v-if="standfirst" class="text-stand mid:mt-4.5 mt-3">{{ standfirst }}</p>
            <Byline class="mid:mt-5.5 mt-4" :name="author" :at="publishedAt" day-only />
          </div>
        </header>

        <header v-else-if="look === 'picture'" class="picture-top">
          <ArticlePicture
            :image="image!"
            :entry-id="entryId"
            priority
            sizes="(min-width: 1280px) 1200px, 100vw"
            class="mid:mx-0 mid:aspect-[1200/620] mid:rounded-lg -mx-5 aspect-6/5 rounded-none"
          />
          <PictureText
            :caption="caption"
            :credit="credit"
            class="mid:text-base mt-3 text-[0.9375rem]"
          />
          <div class="mid:mt-11 mx-auto mt-6 max-w-[47.5rem]">
            <SectionLink :section="section" />
            <h1 :id="headlineId" class="type-title mt-2.5">{{ headline }}</h1>
            <p v-if="standfirst" class="text-stand mid:mt-4.5 mt-3">{{ standfirst }}</p>
            <Byline class="mid:mt-5.5 mt-4" :name="author" :at="publishedAt" />
          </div>
        </header>

        <header v-else>
          <div
            class="words-top mid:min-h-105 mid:p-14 flex min-h-75 flex-col justify-end rounded-lg px-6 py-7"
            :class="look === 'opinion' ? 'bg-primary text-primary-contrast' : 'bg-surface'"
          >
            <SectionLink :section="section" :dark="look === 'opinion'" />
            <h1 :id="headlineId" class="type-panel mt-2.5 max-w-[11em]">{{ headline }}</h1>
            <p
              v-if="look === 'opinion' && standfirst"
              class="text-stand mid:mt-5 mt-3 max-w-[28em]"
            >
              {{ standfirst }}
            </p>
          </div>
          <template v-if="image">
            <ArticlePicture
              :image="image"
              :entry-id="entryId"
              sizes="(min-width: 1280px) 1200px, 100vw"
              class="mid:mt-6 mt-3.5 aspect-[1200/620]"
            />
            <PictureText
              :caption="caption"
              :credit="credit"
              class="mid:text-base mt-3 text-[0.9375rem]"
            />
          </template>
          <div class="mid:mt-9 mx-auto mt-6 max-w-[47.5rem]">
            <p v-if="look === 'words' && standfirst" class="text-stand mid:mb-5.5 mb-4">
              {{ standfirst }}
            </p>
            <Byline :name="author" :at="publishedAt" />
          </div>
        </header>
      </Container>

      <Container width="narrow" :class="look === 'person' ? 'mid:mt-18 mt-7' : 'mid:mt-9 mt-7'">
        <PictureText
          v-if="look === 'person'"
          :caption="caption"
          :credit="credit"
          class="mb-7 text-base"
        />
        <EditorPlaceholder v-if="editing && !data.body" :label="t('article.bodyHint')" />
        <ArticleBody v-else :doc="data.body" :entry-id="entryId" />
        <ArticleNotes
          v-if="section === 'opinion' || authorNote"
          :author-note="authorNote"
          :opinion="section === 'opinion'"
        />
        <ArticleFacts :heading="data.factsHeading" :facts="data.facts" />
        <p v-if="correction" class="border-border mt-13 border-t pt-5">
          <strong v-if="correctedAt" class="font-semibold"
            >{{ t('article.corrected', { at: date.dayAndTime(correctedAt) }) }}{{ ' ' }}</strong
          >{{ correction }}
        </p>
      </Container>
    </article>
    <RelatedStories :section="section" />
  </Section>
</template>
