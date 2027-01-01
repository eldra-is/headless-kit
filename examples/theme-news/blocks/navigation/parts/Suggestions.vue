<script setup lang="ts">
/** The newest hits of what is being typed, at most four, and the way to all of them. */
import { computed } from 'vue';
import { Link, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../../app/components/EldraRouterLink.vue';
import MarkedText from '../../../app/components/news/MarkedText.vue';
import MoreLink from '../../../app/components/news/MoreLink.vue';
import { useNewsDate } from '../../../app/composables/useNewsDate';
import { useSearch } from '../../../app/composables/useSearch';

const props = defineProps<{ query: string; searchPath: string }>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useI18n();
const { day } = useNewsDate();
const typed = computed(() => props.query.trim());
const { found, hasOlder, pending, countText } = useSearch(() =>
  typed.value.length < 2 ? '' : typed.value
);

const suggestions = computed(() => found.value.slice(0, 4));
const allHref = computed(() => `${props.searchPath}?q=${encodeURIComponent(typed.value)}`);
const onClick = (event: MouseEvent): void => {
  if ((event.target as Element).closest('a') !== null) emit('leave');
};
</script>

<template>
  <div @click="onClick">
    <VisuallyHidden as="p" role="status">{{
      typed.length < 2 || pending ? '' : countText
    }}</VisuallyHidden>
    <ul v-if="suggestions.length > 0" class="mt-5.5 mb-3.5">
      <li v-for="story in suggestions" :key="story.id" class="border-border not-first:border-t">
        <Link
          :href="story.path"
          :as="EldraRouterLink"
          :underline="false"
          class="mid:text-[1.375rem] font-heading block py-3 text-[1.1875rem] leading-tight font-bold tracking-[-0.015em]"
        >
          <span class="mid:gap-5 flex items-baseline justify-between gap-3.5">
            <span class="min-w-0"><MarkedText :text="story.headline" :query="typed" /></span>
            <time
              v-if="story.publishedAt"
              :datetime="story.publishedAt"
              class="text-muted font-body text-meta shrink-0 font-normal tracking-normal"
              >{{ day(story.publishedAt) }}</time
            >
          </span>
        </Link>
      </li>
    </ul>
    <MoreLink v-if="found.length > 4" :href="allHref">{{
      hasOlder ? t('search.seeAllOfThem') : t('search.seeAll', { count: found.length })
    }}</MoreLink>
    <p v-else-if="typed.length >= 2 && !pending && found.length === 0" class="text-muted mt-5.5">
      {{ t('search.none', { query: typed }) }}
    </p>
  </div>
</template>
