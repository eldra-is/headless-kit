<script setup lang="ts">
/** What did not make it into the cart when several things were put in it at once. */
import { ref, watch } from 'vue';
import { Button, Notice } from '@eldrajs/ui';
import { listFormat } from '@eldrajs/sdk/format/list';
import { useI18n } from 'vue-i18n';
import { useNotAdded } from '../../../app/composables/useNotAdded';

const { t, locale } = useI18n();
const notAdded = useNotAdded();
const trying = ref(false);
async function tryAgain(): Promise<void> {
  trying.value = true;
  await notAdded.value?.retry();
  trying.value = false;
}
// The button that had the focus goes with the notice.
const notice = ref<InstanceType<typeof Notice> | null>(null);
watch(notAdded, (now) => {
  const root = notice.value?.$el as HTMLElement | undefined;
  const drawer = root?.closest('dialog');
  if (now !== null || !drawer || !root!.contains(document.activeElement)) return;
  drawer.tabIndex = -1;
  drawer.focus();
});
const names = (all: string[]): string =>
  listFormat(locale.value, { type: 'conjunction' }).format(all);
</script>

<template>
  <Notice
    v-if="notAdded"
    ref="notice"
    tone="danger"
    :text="t('cart.notAdded', { product: names(notAdded.names) })"
    closable
    @close="notAdded = null"
  >
    <template #actions>
      <Button type="button" variant="outline" size="sm" :loading="trying" @click="tryAgain">{{
        t('cart.tryAgain')
      }}</Button>
    </template>
  </Notice>
</template>
