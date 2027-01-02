<script setup lang="ts">
/** The search under the header: the field has the focus, and the newest hits stand under it. */
import { Container } from '@eldrajs/ui';
import { inject, nextTick, onMounted, ref } from 'vue';
import SearchField from '../../../app/components/news/SearchField.vue';
import { ARCHIVE_KEY } from '../../../app/news/keys';
import Suggestions from './Suggestions.vue';

const props = defineProps<{ searchPath: string }>();
defineEmits<{ leave: [] }>();

const query = ref('');
const field = ref<InstanceType<typeof SearchField> | null>(null);
const ready = ref(false);
const archive = inject(ARCHIVE_KEY, null);

onMounted(async () => {
  await nextTick();
  field.value?.focus();
  await archive?.warm(props.searchPath).catch(() => {});
  ready.value = true;
});
</script>

<template>
  <Container width="wide" role="search" class="mid:pt-5 mid:pb-12 pt-2 pb-8">
    <SearchField ref="field" v-model="query" :action="searchPath" />
    <Suggestions v-if="ready" :query="query" :search-path="searchPath" @leave="$emit('leave')" />
  </Container>
</template>
