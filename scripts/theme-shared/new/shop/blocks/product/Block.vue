<script setup lang="ts">
/**
 * The product of the page, as plain as it can be: it sells the product's first variant. A shop needs a
 * choice of variants, stock and delivery too; `examples/starter-nuxt/blocks/product-detail` has them.
 */
import { computed } from 'vue';
import { Button, Container, EditorPlaceholder, Price, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useQuickAdd } from '../../app/composables/useQuickAdd';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { useMoney } from '../../app/storefront/money';

const props = defineProps<{ entry: EldraBlockEntry<'product'> }>();
const { data } = useBlockData(props, 'product');
const editing = useEditing();
const { t } = useI18n();
const headingId = `product-heading-${useUiId()}`;

const storefront = useStorefront();
const money = useMoney();
const handle = computed(() => data.value.productHandle || storefront.route.productHandle);
const result = storefront.catalog.product(handle);
const product = result.data;
const price = computed(() => product.value?.price ?? null);
const { add, busy } = useQuickAdd();
</script>

<template>
  <Section v-if="product" spacing="md" :labelled-by="headingId">
    <Container width="wide" class="@tablet:grid-cols-2 grid gap-8">
      <UiImage
        v-if="product.images[0]"
        :src="product.images[0].src"
        :alt="product.images[0].alt"
        aspect="1/1"
        sizes="(min-width: 48rem) 50vw, 100vw"
        priority
      />
      <div class="flex flex-col items-start gap-5">
        <h1 :id="headingId" class="text-h1">{{ product.title }}</h1>
        <Price
          v-if="price && price.soldInCurrency !== false"
          :amount="money.minor(price.amount, price.currency)"
          :compare-at="
            price.compareAt == null ? null : money.minor(price.compareAt, price.currency)
          "
          :currency="price.currency"
        />
        <p v-if="product.description" class="max-w-prose">{{ product.description }}</p>
        <Button
          variant="primary"
          size="lg"
          :disabled="!product.available"
          :loading="busy"
          @click="add({ handle: product.handle })"
          >{{ product.available ? t('productCard.add') : t('product.soldOut') }}</Button
        >
      </div>
    </Container>
  </Section>
  <Section v-else-if="result.pending.value" spacing="md">
    <Container width="wide">
      <p aria-busy="true">{{ t('loading') }}</p>
    </Container>
  </Section>
  <Section v-else-if="editing" spacing="md">
    <Container width="wide">
      <EditorPlaceholder :label="t('product.hintLabel')" :help="t('product.hintHelp')" />
    </Container>
  </Section>
</template>
