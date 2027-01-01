<script setup lang="ts">
/** What is written about the product beside its facts; the one that is there alone has the whole width. */
import { computed } from 'vue';
import { renderRichTextDoc } from '@eldrajs/theme-vue';
import { Container, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useUiId } from '../../../app/composables/useUiId';
import type { StorefrontProduct } from '../../../app/storefront/types';
import { safeHref } from '../../../app/utils/links';
import { describe } from '../description';

const props = defineProps<{ product: StorefrontProduct }>();
const { t } = useI18n();
const id = `about-${useUiId()}`;
const described = computed(() => describe(props.product.descriptionDoc, props.product.description));
const Written = () => renderRichTextDoc(described.value.about, { safeHref, minHeadingLevel: 3 });
</script>

<template>
  <Section
    v-if="described.about || described.specs.length > 0"
    as="section"
    :labelled-by="described.about ? id : `${id}-specs`"
  >
    <Container width="wide">
      <div
        class="grid gap-10"
        :class="described.about && described.specs.length > 0 && 'wide:grid-cols-2 wide:gap-18'"
      >
        <div v-if="described.about">
          <h2 :id="id" class="text-h2">{{ t('product.about') }}</h2>
          <div class="prose-eldra mt-5 max-w-[34em] text-lg"><Written /></div>
        </div>
        <div v-if="described.specs.length > 0">
          <h2 :id="`${id}-specs`" class="text-h2">{{ t('product.specs') }}</h2>
          <table class="mt-3.5 w-full border-collapse" :aria-labelledby="`${id}-specs`">
            <tbody>
              <tr v-for="spec in described.specs" :key="spec.label" class="border-border border-b">
                <th scope="row" class="text-muted w-[44%] py-[13px] pr-4 text-left font-normal">
                  {{ spec.label }}
                </th>
                <td class="py-[13px] font-semibold">{{ spec.value }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </Container>
  </Section>
</template>
