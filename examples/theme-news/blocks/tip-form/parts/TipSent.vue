<script setup lang="ts">
/** The thank you that stands where the form was, and takes the focus it had. */
import { nextTick, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../../app/components/EldraIcon.vue';
import MoreLink from '../../../app/components/news/MoreLink.vue';

defineProps<{ title: string; text: string }>();
const { t } = useI18n();
const root = ref<HTMLElement | null>(null);
onMounted(async () => {
  await nextTick();
  root.value?.focus();
});
</script>

<template>
  <div
    ref="root"
    role="status"
    tabindex="-1"
    class="bg-surface mid:px-12 mid:pt-13 mid:pb-11 eldra-focus self-start rounded-lg px-6 pt-8 pb-7"
  >
    <EldraIcon name="check" class="text-success size-11!" aria-hidden="true" />
    <h2 class="type-section mt-5 mb-3.5">{{ title }}</h2>
    <p class="text-[1.1875rem]">{{ text }}</p>
    <p class="mt-5">
      <MoreLink href="/">{{ t('form.home') }}</MoreLink>
    </p>
  </div>
</template>
