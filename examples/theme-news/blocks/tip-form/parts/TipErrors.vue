<script setup lang="ts">
/** What stands in the way of sending the tip, each line a link to the field it is about. */
import { ref } from 'vue';
import { Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';

defineProps<{ failures: readonly string[]; todos: ReadonlyArray<{ id: string; text: string }> }>();
const { t } = useI18n();
const root = ref<HTMLElement | null>(null);
defineExpose({ focus: () => root.value?.focus() });

function goTo(event: Event, id: string): void {
  const field = document.getElementById(id);
  if (field === null) return;
  event.preventDefault();
  field.focus();
}
</script>

<template>
  <div
    ref="root"
    role="alert"
    tabindex="-1"
    class="bg-surface mid:px-7.5 mid:py-6.5 eldra-focus rounded-lg p-5.5"
  >
    <h2 class="mb-1.5 text-[1.375rem] leading-tight">{{ t('form.errorTitle') }}</h2>
    <p v-for="failure in failures" :key="failure">{{ failure }}</p>
    <ul v-if="todos.length > 0">
      <li v-for="todo in todos" :key="todo.id">
        <Link
          :href="`#${todo.id}`"
          class="inline-flex min-h-8 items-center decoration-current"
          @click="goTo($event, todo.id)"
          >{{ todo.text }}</Link
        >
      </li>
    </ul>
  </div>
</template>
