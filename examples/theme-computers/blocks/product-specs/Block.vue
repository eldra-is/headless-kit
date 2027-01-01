<script setup lang="ts">
/** The facts of the product on the page, out of the list at the end of its description. */
import { computed } from 'vue';
import { Container, EditorPlaceholder, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { describe } from '../../app/storefront/specs';
import { authorText } from '../../app/utils/authorText';
import { plainText } from '../../app/utils/plainText';

const props = defineProps<{ entry: EldraBlockEntry<'product-specs'> }>();
const { data } = useBlockData(props, 'product-specs');
const { t } = useI18n();
const editing = useEditing();
const headingId = `specs-${useUiId()}`;
const { catalog, route } = useStorefront();

const product = catalog.product(
  computed(() => plainText(data.value.productHandle) || route.productHandle)
).data;
const specs = computed(
  () => describe(product.value?.descriptionDoc, product.value?.description ?? '').specs
);
</script>

<template>
  <Section v-if="specs.length > 0" as="section" :labelled-by="headingId">
    <Container width="wide">
      <h2 :id="headingId" class="text-h2">{{ authorText(data.heading) || t('product.specs') }}</h2>
      <dl class="wide:grid-cols-2 mt-7 grid gap-x-14">
        <div
          v-for="{ label, value } in specs"
          :key="label"
          class="border-border grid grid-cols-[minmax(0,9.375rem)_minmax(0,1fr)] gap-4 border-t py-[15px]"
        >
          <dt class="text-muted [overflow-wrap:anywhere]">{{ label }}</dt>
          <dd class="font-semibold [overflow-wrap:anywhere]">{{ value }}</dd>
        </div>
      </dl>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('product.specsHintLabel')"
    :help="t('product.specsHintHelp')"
  />
</template>
