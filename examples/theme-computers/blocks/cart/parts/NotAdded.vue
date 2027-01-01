<script setup lang="ts">
/** What did not make it into the cart when several things were put in it at once. */
import { ref } from 'vue';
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
const names = (all: string[]): string =>
  listFormat(locale.value, { type: 'conjunction' }).format(all);
</script>

<template>
  <Notice
    v-if="notAdded"
    tone="danger"
    :text="t('cart.notAdded', { product: names(notAdded.names) })"
  >
    <template #actions>
      <Button type="button" variant="outline" size="sm" :loading="trying" @click="tryAgain">{{
        t('cart.tryAgain')
      }}</Button>
    </template>
  </Notice>
</template>
