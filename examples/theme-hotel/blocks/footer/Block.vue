<script setup lang="ts">
/** The end of every page: who the hotel is, how to reach it, and the last links. */
import { computed } from 'vue';
import { Container, Link } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useAuthorLink } from '../../app/composables/useAuthorLink';
import { useBlockData } from '../../app/composables/useBlockData';
import { authorText } from '../../app/utils/authorText';
import { mailHref, phoneHref } from '../../app/utils/contact';

const props = defineProps<{ entry: EldraBlockEntry<'footer'> }>();
const { data } = useBlockData(props, 'footer');
const { t } = useI18n();
const authorLink = useAuthorLink();

const brand = computed(() => authorText(data.value.brandText));
const address = computed(() => authorText(data.value.address));
const phone = computed(() => authorText(data.value.phone));
const email = computed(() => authorText(data.value.email));
const links = computed(() =>
  (data.value.links ?? []).flatMap((value) => {
    const link = authorLink(value);
    return link === null ? [] : [link];
  })
);
</script>

<template>
  <footer data-hotel-footer class="bg-surface text-text @container">
    <Container
      width="wide"
      class="@mid:flex @mid:flex-wrap @mid:justify-between @mid:gap-x-16 @mid:gap-y-6 grid grid-cols-1 gap-5 leading-[1.9]"
    >
      <p v-if="brand || address">
        <strong v-if="brand" class="block font-semibold">{{ brand }}</strong>
        <span v-if="address" class="block">{{ address }}</span>
      </p>
      <p v-if="phone || email">
        <span v-if="phone" class="block"
          ><Link
            :href="phoneHref(phone)"
            variant="standalone"
            :underline="false"
            class="swipe-line font-normal"
            >{{ phone }}</Link
          ></span
        >
        <span v-if="email" class="block"
          ><Link
            :href="mailHref(email)"
            variant="standalone"
            :underline="false"
            class="swipe-line font-normal wrap-anywhere [&>span]:whitespace-normal"
            >{{ email }}</Link
          ></span
        >
      </p>
      <nav v-if="links.length > 0" :aria-label="t('footer.nav')">
        <ul>
          <li v-for="(link, index) in links" :key="index">
            <Link
              v-bind="link.to"
              variant="standalone"
              :underline="false"
              class="swipe-line font-normal"
              >{{ link.label }}</Link
            >
          </li>
        </ul>
      </nav>
    </Container>
  </footer>
</template>
