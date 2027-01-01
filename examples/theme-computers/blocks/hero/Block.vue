<script setup lang="ts">
/**
 * The opening of the front page: one message with its buttons and a picture, and up to two smaller ways
 * in beside it. What it looks like is set by the `--hero-*` variables of `app/assets/main.css`.
 */
import { computed } from 'vue';
import { Button, Container, EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { selectValue } from '@eldrajs/theme-core';
import { useI18n } from 'vue-i18n';
import UiImage from '../../app/components/ui/UiImage.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

const MAX_BUTTONS = 2;
const MAX_SIDES = 2;

const props = defineProps<{ entry: EldraBlockEntry<'hero'> }>();
const { data, entryId } = useBlockData(props, 'hero');
const { t } = useI18n();
const editing = useEditing();
const headingId = `hero-${useUiId()}`;
const { themeLink } = useThemeLinks();

const heading = computed(() => authorText(data.value.heading) || t('hero.heading'));
const buttons = computed(() =>
  (data.value.buttons ?? [])
    .flatMap(({ link, label }) => {
      const found = themeLink(link, label);
      return found === null || found.label === '' ? [] : [found];
    })
    .slice(0, MAX_BUTTONS)
);
const sides = computed(() =>
  (data.value.sides ?? [])
    .flatMap(({ link, label, small, picture }) => {
      const found = themeLink(link, label);
      return found === null || found.label === ''
        ? []
        : [{ link: found, small: authorText(small), picture: picture?.url }];
    })
    .slice(0, MAX_SIDES)
);
const picture = computed(() => {
  const { picture: media, pictureAlt, pictureStyle } = data.value;
  if (!media?.url) return null;
  const isPhoto = selectValue(pictureStyle) === 'photo';
  return { ...media, isPhoto, alt: authorText(pictureAlt) || (media.altText ?? '') };
});
</script>

<template>
  <Section
    as="section"
    spacing="none"
    :labelled-by="headingId"
    class="pb-[var(--eldra-section-md)]"
  >
    <Container width="wide">
      <EditorPlaceholder
        v-if="editing && picture === null && buttons.length === 0"
        class="mb-4"
        :label="t('hero.hintLabel')"
        :help="t('hero.hintHelp')"
      />
      <div class="hero-box">
        <div class="hero" :data-sides="sides.length">
          <div
            class="hero-banner"
            :data-picture="picture === null ? 'none' : picture.isPhoto ? 'photo' : 'cut-out'"
          >
            <div class="hero-words">
              <div class="hero-heading-room">
                <h1 :id="headingId" class="hero-heading" :style="longWord(heading)">
                  {{ heading }}
                </h1>
              </div>
              <p v-if="authorText(data.text)" class="hero-text">{{ data.text }}</p>
              <div v-if="buttons.length > 0" class="hero-buttons">
                <Button
                  v-for="(button, index) in buttons"
                  :key="index"
                  variant="primary"
                  size="lg"
                  :href="button.href"
                  :as="button.as"
                  class="hero-button"
                  :class="index > 0 && 'hero-button-second'"
                  >{{ button.label }}</Button
                >
              </div>
            </div>
            <div v-if="picture" class="hero-picture">
              <UiImage
                :src="picture.url"
                :alt="picture.alt"
                :framing="picture.isPhoto ? picture.framing : undefined"
                :entry-id="picture.isPhoto ? entryId : undefined"
                :field-path="picture.isPhoto ? 'picture' : undefined"
                :fit="picture.isPhoto ? 'cover' : 'contain'"
                fill
                priority
                sizes="(min-width: 1000px) 50vw, 100vw"
                :classes="{ frame: 'bg-transparent', media: 'h-full w-full' }"
              />
            </div>
          </div>
          <ul
            v-if="sides.length > 0"
            class="hero-sides"
            :style="longWord(sides.map(({ link, small }) => `${small} ${link.label}`).join(' '))"
            :aria-label="t('hero.sides')"
          >
            <li v-for="({ link, small, picture: cutOut }, index) in sides" :key="index">
              <Link
                :href="link.href"
                :as="link.as"
                class="hero-side"
                :class="!cutOut && 'hero-side-words'"
                :classes="{ label: 'contents' }"
              >
                <span class="hero-side-name">
                  <small v-if="small" :style="longWord(small)">{{ small }}</small>
                  <b :style="longWord(link.label)">{{ link.label }}</b>
                </span>
                <span v-if="cutOut" class="hero-side-picture">
                  <UiImage
                    :src="cutOut"
                    alt=""
                    fit="contain"
                    fill
                    sizes="(min-width: 620px) 220px, 50vw"
                    :classes="{ frame: 'bg-transparent', media: 'h-full w-full' }"
                  />
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </Container>
  </Section>
</template>

<style scoped>
/* By the room the banner has in rem, so that larger text gets the layout of a narrower page. */
.hero-box {
  container: hero / inline-size;
}
.hero {
  display: grid;
  gap: var(--hero-gap);
}
.hero-banner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  overflow: hidden;
  border-radius: var(--hero-radius);
  background: var(--hero-ground);
  color: var(--hero-ink);
  --eldra-color-focus: var(--hero-ink);
  --eldra-color-focus-inner: var(--hero-ground);
}
.hero-words {
  display: contents;
}
.hero-heading-room {
  container-type: inline-size;
  order: 1;
  padding: 1.75rem var(--hero-pad-small) 0;
}
.hero-heading {
  /* In a long word a letter is rather more than half as wide as it is tall. */
  font-size: min(var(--hero-size-small), 100cqi / (var(--letters) * 0.58));
  font-weight: var(--hero-weight);
  line-height: var(--hero-line);
  letter-spacing: var(--hero-tracking);
  overflow-wrap: break-word;
}
.hero-text {
  order: 2;
  max-width: 24rem;
  margin-top: 0.75rem;
  color: var(--hero-muted);
  padding-inline: var(--hero-pad-small);
  font-size: 1.1875rem;
  line-height: 1.45;
}
.hero-picture {
  position: relative;
  order: 3;
  height: 15rem;
}
[data-picture='cut-out'] > .hero-picture {
  margin: 0.75rem var(--hero-pad-small);
}
[data-picture='photo'] > .hero-picture {
  margin-top: 1.25rem;
}
.hero-buttons {
  display: flex;
  order: 4;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 1rem var(--hero-pad-small) var(--hero-pad-small);
}
[data-picture='none'] .hero-buttons {
  padding-top: 2.5rem;
}
.hero-banner:not(:has(.hero-buttons)) {
  padding-bottom: var(--hero-pad-small);
}
.hero-button {
  flex: 1 1 auto;
  max-width: 100%;
  padding-inline: 1.125rem;
  background: var(--hero-button);
  color: var(--hero-button-ink);
  height: auto;
  min-height: var(--eldra-control-height-lg);
  padding-block: 0.375rem;
  font-weight: 700;
  line-height: 1.2;
  white-space: normal;
  text-align: center;
  & :deep([data-part='label']) {
    min-width: 0;
    white-space: normal;
  }
  &:hover {
    text-decoration: underline 2px;
    text-underline-offset: 3px;
  }
}
.hero-button-second {
  background: transparent;
  box-shadow: inset 0 0 0 var(--hero-second-line);
  color: var(--hero-second-ink);
}

.hero-sides {
  display: grid;
  grid-template-columns: repeat(
    auto-fit,
    minmax(min(100%, max(9rem, var(--letters) * 0.45rem + 2rem)), 1fr)
  );
  gap: var(--hero-gap);
}
.hero-side {
  display: grid;
  grid-template-rows: 6rem auto;
  gap: 0.75rem;
  height: 100%;
  padding: 1rem;
  border-radius: var(--hero-radius);
  background: var(--hero-side-ground);
  color: var(--color-text);
  text-decoration: none;
}
.hero-side-words {
  grid-template-rows: auto;
  align-content: end;
}
.hero-side-name {
  --word: 100cqi / (var(--letters) * 0.56);
  container-type: inline-size;
  order: 2;
  min-width: 0;
  overflow-wrap: anywhere;
  & small {
    display: block;
    margin-bottom: 0.375rem;
    color: var(--hero-side-muted);
    font-size: max(0.8125rem, min(var(--side-small, 1rem), var(--word)));
    line-height: 1.3;
  }
  & b {
    font: 700 1.1875rem/1.15 var(--eldra-font-heading);
    font-size: max(0.8125rem, min(var(--side-name, 1.1875rem), var(--word)));
  }
}
.hero-side:hover b {
  text-decoration: underline 2px;
  text-underline-offset: 3px;
}
.hero-side-picture {
  position: relative;
  filter: var(--hero-side-filter);
}

@container hero (width >= 38.75rem) {
  .hero-banner {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    min-height: var(--hero-height-middle);
  }
  .hero-banner[data-picture='photo'] {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  }
  .hero-banner[data-picture='none'] {
    grid-template-columns: minmax(0, 1fr);
    min-height: var(--hero-height-words);
  }
  .hero-words {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: var(--hero-pad) 0 var(--hero-pad) var(--hero-pad);
  }
  .hero-banner:is([data-picture='photo'], [data-picture='none']) .hero-words {
    padding-right: var(--hero-pad);
  }
  .hero-heading-room {
    width: 100%;
    padding: 0;
  }
  .hero-heading {
    font-size: min(var(--hero-size), 100cqi / (var(--letters) * 0.58));
  }
  [data-picture='photo'] .hero-heading {
    font-size: min(var(--hero-size-photo), 100cqi / (var(--letters) * 0.58));
  }
  [data-picture='none'] .hero-heading {
    max-width: 10em;
    font-size: min(var(--hero-size-words), 100cqi / (var(--letters) * 0.58));
  }
  .hero-text {
    margin-top: 1.125rem;
    padding: 0;
  }
  .hero-buttons,
  [data-picture='none'] .hero-buttons {
    margin-top: auto;
    padding: 1.75rem 0 0;
  }
  .hero-button {
    flex: none;
    padding-inline: 1.75rem;
  }
  .hero-banner > .hero-picture {
    height: auto;
    margin: 0;
  }
  .hero-banner[data-picture='cut-out'] > .hero-picture {
    margin: 2.25rem 1.75rem 2.25rem 0;
  }
  .hero-side {
    grid-template-columns: minmax(0, 1fr) 46%;
    grid-template-rows: minmax(0, 1fr);
    gap: 0;
    min-height: 12.5rem;
    padding: 1.25rem 1.25rem 1.5rem 1.75rem;
  }
  .hero-side-words {
    grid-template-columns: minmax(0, 1fr);
  }
  .hero-side-name {
    order: 0;
    align-self: end;
    & b {
      --side-name: var(--side-name-wide, 1.5rem);
    }
  }
}
@container hero (width >= 62.5rem) {
  .hero[data-sides='1'],
  .hero[data-sides='2'] {
    grid-template-columns: minmax(0, 2.15fr) minmax(0, 1fr);
  }
  .hero-banner:not([data-picture='none']),
  .hero:not([data-sides='0']) > .hero-banner {
    min-height: var(--hero-height);
  }
  .hero-sides {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: 1fr;
  }
  /* One way in is as tall as the banner, its picture over its name. */
  .hero[data-sides='1'] .hero-side:not(.hero-side-words) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
    gap: 1.25rem;
    padding: 1.75rem;
  }
  .hero[data-sides='1'] .hero-side-name {
    order: 2;
  }
}
</style>
