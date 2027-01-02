<script setup lang="ts">
/** One message on a dark panel, a photo beside it and, where the two meet, a cut-out of the product. */
import { computed } from 'vue';
import { Button, Container, Section } from '@eldrajs/ui';
import { useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { productSlugOf } from '../../app/utils/productSlug';
import PriceTag from './parts/PriceTag.vue';
import { longWord } from '../../app/utils/longWord';

const props = defineProps<{ entry: EldraBlockEntry<'campaign'> }>();
const { data, entryId } = useBlockData(props, 'campaign');
const { t } = useI18n();
const headingId = `campaign-${useUiId()}`;
const resolveLink = useEldraLink();
const { themeLink } = useThemeLinks();

const button = computed(() => themeLink(data.value.buttonLink));
const slugs = computed(() => {
  const slug = productSlugOf(resolveLink(data.value.product));
  return slug === null ? [] : [slug];
});
const result = useStorefront().catalog.byHandles(slugs);
const tags = useProductTiles(() => result.data.value);
const product = computed(() => (data.value.picture ? tags.value[0] : undefined));
</script>

<template>
  <Section as="section" :labelled-by="headingId">
    <Container width="wide">
      <div
        data-section="primary"
        class="campaign bg-primary text-primary-contrast relative grid grid-cols-1 overflow-hidden rounded-lg"
        :class="data.picture ? 'mid:min-h-[520px] mid:grid-cols-2' : 'mid:min-h-[400px]'"
      >
        <div
          class="campaign-words mid:px-12 mid:py-14 flex flex-col items-start justify-between gap-7 px-6 py-8"
        >
          <h2
            :id="headingId"
            class="campaign-heading word-room mid:text-[4rem] tiny:text-[2.75rem] w-full max-w-[max(5em,calc(var(--letters)*0.56em))] text-[3rem] leading-[0.98] font-extrabold tracking-[-0.02em] break-words"
            :style="longWord(data.heading || t('campaign.heading'))"
          >
            <span>{{ data.heading || t('campaign.heading') }}</span>
          </h2>
          <Button
            v-if="button"
            variant="primary"
            size="lg"
            :href="button.href"
            :as="button.as"
            class="bg-signal text-signal-contrast hover:bg-signal word-button px-[26px] font-bold [--word-button:var(--eldra-control-height-lg)]"
            >{{ data.buttonLabel || t('campaign.button') }}</Button
          >
        </div>
        <div v-if="data.picture" class="campaign-picture mid:h-auto relative h-[420px]">
          <UiImage
            :src="data.picture.url"
            :alt="authorText(data.pictureAlt) || data.picture.altText || ''"
            :framing="data.picture.framing"
            :entry-id="entryId"
            field-path="picture"
            fill
            sizes="(min-width: 801px) 50vw, 100vw"
          />
          <img
            v-if="data.cutout"
            :src="data.cutout.url"
            alt=""
            class="campaign-cutout mid:block absolute bottom-[4%] left-0 hidden h-[92%] w-auto max-w-none -translate-x-1/2"
          />
          <PriceTag v-if="product" :entry="product" :link-as="EldraRouterLink" />
        </div>
      </div>
    </Container>
  </Section>
</template>
