<script setup lang="ts">
/** The search field and its button: a plain form to the search page, which works without a script. */
import { Button, Input, VisuallyHidden } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { SEARCH_PATH } from '../../utils/links';
import { useUiId } from '../../composables/useUiId';

const props = withDefaults(defineProps<{ action?: string; role?: 'search' }>(), {
  action: SEARCH_PATH,
  role: undefined,
});
defineEmits<{ submit: [event: Event] }>();
const query = defineModel<string>({ required: true });

const { t } = useI18n();
const locale = useEldraLocale();
const id = `search-${useUiId()}`;
const form = ref<HTMLFormElement | null>(null);
defineExpose({ focus: () => form.value?.querySelector('input')?.focus() });
</script>

<template>
  <form
    ref="form"
    :role="role"
    method="get"
    :action="locale.path(props.action)"
    class="mid:gap-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2.5"
    @submit="$emit('submit', $event)"
  >
    <VisuallyHidden as="label" :for="id">{{ t('search.label') }}</VisuallyHidden>
    <Input
      :id="id"
      v-model="query"
      type="search"
      name="q"
      size="lg"
      autocomplete="off"
      :placeholder="t('search.label')"
      :classes="{ control: 'mid:text-xl mid:px-5.5 px-4 text-lg' }"
    />
    <Button type="submit" variant="primary" size="lg" class="mid:px-7 px-5">{{
      t('search.submit')
    }}</Button>
  </form>
</template>
