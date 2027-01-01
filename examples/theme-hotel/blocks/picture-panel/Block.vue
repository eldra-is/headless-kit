<script setup lang="ts">
/** A large picture with a few words on a panel beside it. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import PanelRow from '../../app/components/PanelRow.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'picture-panel'> }>();
const { data, entryId } = useBlockData(props, 'picture-panel');
const { t } = useI18n();
const editing = useEditing();
const headingId = `picture-panel-${useUiId()}`;

const heading = computed(() => authorText(data.value.heading));
const strong = computed(() => authorText(data.value.strong));
const text = computed(() => authorText(data.value.text));
</script>

<template>
  <Section v-if="heading || editing" spacing="none" :labelled-by="heading ? headingId : undefined">
    <Container width="wide" class="@mid:pt-30 pt-18">
      <PanelRow>
        <template #picture="{ box, sizes }">
          <UiImageSlot
            :picture="data.picture"
            empty="plate"
            :sizes="sizes"
            :class="box"
            :entry-id="entryId"
            field-path="picture"
          />
        </template>
        <h2 v-if="heading" :id="headingId" class="text-panel">{{ heading }}</h2>
        <EditorPlaceholder v-else inline :label="t('editor.heading')" />
        <p v-if="strong" class="@mid:mt-2.5 mt-3.5 font-semibold">{{ strong }}</p>
        <p v-if="text" class="@mid:mt-2 mt-3">{{ text }}</p>
      </PanelRow>
    </Container>
  </Section>
</template>
