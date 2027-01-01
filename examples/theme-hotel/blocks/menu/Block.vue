<script setup lang="ts">
/** What is served, in courses, beside a picture that follows the reader down a long list. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'menu'> }>();
const { data, entryId } = useBlockData(props, 'menu');
const { t } = useI18n();
const editing = useEditing();
const headingId = `menu-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const hours = computed(() => authorText(data.value.hours));
const note = computed(() => authorText(data.value.note));

interface Course {
  name: string;
  dishes: Array<{ name: string; text: string; price: string }>;
}
/** Dishes that stand together under the same course share its heading. */
const courses = computed(() => {
  const found: Course[] = [];
  for (const item of data.value.items ?? []) {
    const name = authorText(item.name);
    if (name === '') continue;
    const course = authorText(item.course);
    if (found.at(-1)?.name !== course) found.push({ name: course, dishes: [] });
    found.at(-1)!.dishes.push({
      name,
      text: authorText(item.text),
      price: authorText(item.price),
    });
  }
  return found;
});
</script>

<template>
  <Section
    v-if="courses.length > 0 || editing"
    spacing="none"
    :labelled-by="heading ? headingId : undefined"
  >
    <Container width="wide" class="part">
      <div class="@mid:grid @mid:grid-cols-3 @mid:items-start gap-2">
        <UiImageSlot
          :picture="data.picture"
          empty="plate"
          sizes="(min-width: 43.8125rem) 33vw, 100vw"
          class="@mid:sticky @mid:top-[calc(var(--eldra-header-height,0px)+0.5rem)] @mid:aspect-auto @mid:h-[560px] @big:h-[760px] aspect-3/2"
          :entry-id="entryId"
          field-path="picture"
        />
        <div class="menu-list @mid:col-span-2 @mid:pt-0 @mid:pl-6 @big:pl-14 pt-9">
          <h2 v-if="heading" :id="headingId" :style="longWord(heading)" class="text-h2">
            {{ heading }}
          </h2>
          <EditorPlaceholder v-else inline :label="t('editor.heading')" />
          <p v-if="hours" class="text-body-lg mt-2">{{ hours }}</p>
          <EditorPlaceholder
            v-if="courses.length === 0"
            inline
            class="mt-9"
            :label="t('editor.items')"
          />
          <template v-for="(course, at) in courses" :key="at">
            <h3 v-if="course.name" class="mt-9 mb-1 text-[1.5rem]">{{ course.name }}</h3>
            <ul :class="{ 'mt-9': !course.name }">
              <li
                v-for="(dish, index) in course.dishes"
                :key="index"
                class="border-border @mid:gap-6 flex justify-between gap-4 border-t py-3.5"
              >
                <div class="min-w-0">
                  <p class="font-semibold">{{ dish.name }}</p>
                  <p v-if="dish.text" class="text-muted">{{ dish.text }}</p>
                </div>
                <p v-if="dish.price" class="font-semibold whitespace-nowrap">{{ dish.price }}</p>
              </li>
            </ul>
          </template>
          <p v-if="note" class="text-muted mt-7">{{ note }}</p>
        </div>
      </div>
    </Container>
  </Section>
</template>
