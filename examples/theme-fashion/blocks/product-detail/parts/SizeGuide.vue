<script setup lang="ts">
/** The sizes of the shop in a table, beside the page. */
import { ref } from 'vue';
import { Button, Drawer } from '@eldrajs/ui';
import { EldraRichText } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useRichTextScrollRegions } from '../../../app/composables/useRichTextScrollRegions';

defineProps<{
  heading: string;
  columns: string[];
  rows: string[][];
  text?: EldraBlockEntry<'product-detail'>['data']['sizeGuideText'];
  entryId: string;
}>();
const { t } = useI18n();
const open = ref(false);
const words = ref<HTMLElement | null>(null);
useRichTextScrollRegions(words, (caption) => caption ?? t('text.table'));
</script>

<template>
  <Button
    type="button"
    variant="link"
    size="sm"
    aria-haspopup="dialog"
    class="h-auto min-h-6 p-0 font-normal"
    @click="open = true"
    >{{ heading }}</Button
  >
  <Drawer v-model="open" side="right" :title="heading">
    <div
      v-if="rows.length > 0"
      class="eldra-focus overflow-x-auto"
      role="region"
      tabindex="0"
      :aria-label="heading"
    >
      <table class="w-full text-left whitespace-nowrap">
        <thead v-if="columns.length > 0" class="text-muted">
          <tr>
            <th
              v-for="(column, index) in columns"
              :key="index"
              scope="col"
              class="py-3 pr-3 font-normal first:pl-3.5"
            >
              {{ column }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, index) in rows" :key="index" class="odd:bg-surface">
            <th scope="row" class="py-3 pr-3 pl-3.5 font-medium">{{ row[0] }}</th>
            <td v-for="(cell, at) in row.slice(1)" :key="at" class="py-3 pr-3">{{ cell }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div ref="words">
      <EldraRichText
        v-if="text"
        class="prose-eldra pt-6"
        :entry-id="entryId"
        field="sizeGuideText"
        :doc="text"
        api-id="product-detail"
        :min-heading-level="3"
      />
    </div>
  </Drawer>
</template>
