<script setup lang="ts">
/** Two pictures of the food and a sentence, on the way to the menu. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { useWideSizes } from '../../app/composables/useWideSizes';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'food-teaser'> }>();
const { data, entryId } = useBlockData(props, 'food-teaser');
const { t } = useI18n();
const editing = useEditing();
const authorLink = useAuthorLink();
const headingId = `food-teaser-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const text = computed(() => authorText(data.value.text));
const more = computed(() => authorLink(data.value.link, data.value.linkLabel));
const wideSizes = useWideSizes();
</script>

<template>
  <Section v-if="heading || editing" spacing="none" :labelled-by="heading ? headingId : undefined">
    <Container width="wide" class="food part">
      <div class="food-photos @mid:grid-cols-3 grid grid-cols-1 gap-2">
        <UiImageSlot
          :picture="data.smallPicture"
          empty="plate"
          sizes="(min-width: 43.8125rem) 33vw, 100vw"
          class="food-small @mid:order-none @mid:aspect-auto @mid:h-[420px] @big:h-[540px] order-2 aspect-3/2"
          :entry-id="entryId"
          field-path="smallPicture"
        />
        <UiImageSlot
          :picture="data.largePicture"
          empty="plate"
          :sizes="wideSizes"
          class="food-large @mid:col-span-2 @mid:aspect-auto @mid:h-[420px] @big:h-[540px] aspect-3/2"
          :entry-id="entryId"
          field-path="largePicture"
        />
      </div>
      <div class="food-words @mid:mt-8 @mid:grid @mid:grid-cols-3 @mid:items-start mt-5 gap-2">
        <h2
          v-if="heading"
          :id="headingId"
          :style="longWord(heading)"
          class="text-h2 @mid:col-span-2"
        >
          {{ heading }}
        </h2>
        <EditorPlaceholder v-else inline class="@mid:col-span-2" :label="t('editor.heading')" />
        <div class="@mid:mt-0 mt-3">
          <p v-if="text" class="@mid:mb-3 mb-1.5 max-w-[26rem]">{{ text }}</p>
          <Link v-if="more" v-bind="more.to" variant="standalone" class="text-link">{{
            more.label
          }}</Link>
        </div>
      </div>
    </Container>
  </Section>
</template>
