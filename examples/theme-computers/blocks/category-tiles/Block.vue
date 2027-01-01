<script setup lang="ts">
/** Ways into the shop, side by side. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import CategoryTiles from '../../app/components/CategoryTiles.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useThemeLinks } from '../../app/composables/useThemeLinks';

const MAX_TILES = 12;

const props = defineProps<{ entry: EldraBlockEntry<'category-tiles'> }>();
const { data } = useBlockData(props, 'category-tiles');
const { t } = useI18n();
const editing = useEditing();
const { themeLink } = useThemeLinks();

const tiles = computed(() =>
  (data.value.items ?? []).slice(0, MAX_TILES).flatMap((item) => {
    const link = themeLink(item.link, item.label);
    return link === null || link.label === '' ? [] : [{ link, picture: item.picture?.url }];
  })
);
</script>

<template>
  <Section v-if="tiles.length > 0" as="section" :aria-label="t('nav.categories')">
    <Container width="wide"><CategoryTiles :tiles="tiles" /></Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('tiles.hintLabel')"
    :help="t('tiles.hintHelp')"
  />
</template>
