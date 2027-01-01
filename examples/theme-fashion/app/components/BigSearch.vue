<script setup lang="ts">
/** The large search field on one line: in the panel from the header, and as the heading of a search. */
import { Button, Input } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { iconComponent } from '../composables/iconComponent';
import { SEARCH_PATH } from '../utils/links';

defineProps<{ autofocus?: boolean }>();
const text = defineModel<string>({ required: true });
const { t } = useI18n();
const locales = useEldraLocale();
</script>

<template>
  <form
    role="search"
    method="get"
    :action="locales.path(SEARCH_PATH)"
    class="on-line flex min-w-0 flex-1 items-center"
  >
    <Input
      v-model="text"
      type="search"
      name="q"
      :clearable="false"
      :autofocus="autofocus || undefined"
      :aria-label="t('searchBar.label')"
      :placeholder="t('searchBar.submit')"
      autocomplete="off"
      class="min-w-0 flex-1"
      :classes="{
        control: 'h-16 mid:h-18 text-[length:var(--search)] tracking-[-0.045em]',
      }"
    />
    <Button
      type="submit"
      variant="ghost"
      icon-only
      :icon="iconComponent('search')"
      :label="t('searchBar.submit')"
      class="size-11 hover:bg-transparent [&_svg]:size-6"
    />
  </form>
</template>
