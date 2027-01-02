<script setup lang="ts">
/** The end of every page: the name and the address, and the way to the rest of the site. */
import { Container } from '@eldrajs/ui';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BrandName from '../../app/components/news/BrandName.vue';
import SiteLinks from '../../app/components/news/SiteLinks.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useLinks } from '../../app/composables/useLinks';
import { useOtherLanguages } from '../../app/composables/useOtherLanguages';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'footer'> }>();
const { data } = useBlockData(props, 'footer');
const { t } = useI18n();
const resolveLinks = useLinks();
const languages = useOtherLanguages();

const brand = computed(() => authorText(data.value.brandText) || t('breadcrumbs.home'));
const address = computed(() => authorText(data.value.address));
const links = computed(() => resolveLinks(data.value.links));
const showLocale = computed(() => data.value.showLocale !== false);
const hasLinks = computed(
  () => links.value.length > 0 || (showLocale.value && languages.value.length > 0)
);
</script>

<template>
  <footer class="site-footer border-border @container border-t">
    <Container
      width="wide"
      class="mid:pt-14 mid:pb-16 flex flex-wrap items-start justify-between gap-x-16 gap-y-8 pt-10 pb-12"
    >
      <div class="min-w-0">
        <BrandName small class="-mt-2.25" :name="brand" />
        <p v-if="address" class="text-muted mt-0.75">{{ address }}</p>
      </div>
      <nav
        v-if="hasLinks"
        :aria-label="t('nav.about')"
        class="mid:basis-[23rem] min-w-0 shrink grow-0 basis-full"
      >
        <ul class="grid grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))] gap-x-6">
          <SiteLinks :links="links" :show-locale="showLocale" link-class="mid:min-h-9 min-h-11" />
        </ul>
      </nav>
    </Container>
  </footer>
</template>
