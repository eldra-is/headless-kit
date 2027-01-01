<script setup lang="ts">
/**
 * Contact and map (spec `02-blocks.md` 1765–1892, new block). The shop's address, opening hours,
 * phone and email beside a short enquiry form, with a map that always keeps an "Open in maps" link
 * reachable outside any embed. `variant`:
 *  - `split` (default): details (5fr) and the form card (7fr) side by side from `@content` (64rem
 *    of the block's own width), with the map spanning both columns below. Below `@content` the
 *    order is details, form, map.
 *  - `details-only`: details and the map side by side (1fr/1fr) from `@content`, vertically
 *    centred; below `@content`, details then map. No form.
 *  - `form-only`: only the heading (optionally visually hidden), intro and the form card, in the
 *    `narrow` container. No details, no map.
 *
 * A single grid (`bodyGridClass`) carries all three possible cells (details/form/map) gated by
 * `v-if`, rather than writing the form or the map markup twice per variant — `split`'s map gets
 * `@content:col-span-2` to wrap onto its own full-width row below the two columns; every other
 * placement difference between variants is just which cells exist and the grid's own template.
 *
 * **Map trust.** `mapEmbed` is a bare URL (spec: "not HTML"), loaded in an `<iframe>` — third-party
 * content, so it is checked against a small allowlist of known map-embed hosts before it is ever
 * used as a `src` (`trustedMapEmbedSrc`, the same idea as `@eldrajs/rich-text`'s
 * `isTrustedEmbedSource`, kept local rather than taking a new package dependency for one host
 * check). `mapImage` always wins when both are set (spec: "or an iframe when only `mapEmbed` is
 * set") — a static image is the spec's own preferred choice ("lighter, no third-party cookies"; Do
 * "prefer a static map image plus a link"), and it never needs a trust check since it goes through
 * the same CMS media pipeline every other image field does.
 *
 * **Error summary and focus (spec → Keyboard & accessibility, "After an error submit, focus moves
 * to the summary").** The form is a vee-validate `Form`: name, email and message are checked by
 * their `rules` when each is left and on submit, and a refused submit fills the `Form`'s summary box
 * with this block's own content (the count and a link to each field in error). The `Form` would
 * move focus to the first field in error; `focus-on-invalid` is off and this block moves it to the
 * summary's own `tabindex="-1"` wrapper instead.
 *
 * **Submitting** is the platform's own form, `forms.submit('contact', { values })`: the seeded
 * `contact` form (`app/formSeeds.ts`) names the fields this block sends (`name`, `email`, `topic`,
 * `orderNumber`, `message`), and who is notified is the merchant's setting on the Forms page, not
 * block data. A `422` puts the platform's message for each field it names under that field
 * (`apiErrors`); a refusal that names none of them, or a spam check not passed, is the summary's
 * own sentence (`formErrors`).
 *
 * **Success.** `forms.submit` resolving `{ ok: true }` swaps the card's content for a
 * `role="status" tabindex="-1"` panel that receives focus (spec: "the card content is replaced").
 * "Send another message" restores an empty form and focuses the Name field (spec: "moves focus to
 * its first field").
 */
import { computed, nextTick, ref } from 'vue';
import {
  Button,
  Container,
  EditorPlaceholder,
  FieldWrapper,
  Link,
  Section,
  VisuallyHidden,
  type ContainerWidth,
  type SelectOption,
} from '@eldrajs/ui';
import {
  FieldInput,
  FieldSelect,
  FieldTextarea,
  Form,
  type FormValues,
} from '@eldrajs/ui/vee-validate';
import { EMAIL_RULES } from '../../app/utils/trimmedRule';
import { authorText } from '../../app/utils/authorText';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useFormSpam } from '../../app/composables/useFormSpam';
import { useForms } from '../../app/composables/useForms';
import { useI18n } from 'vue-i18n';
import { useUiId } from '../../app/composables/useUiId';
import EldraIcon from '../../app/components/EldraIcon.vue';
import FormHoneypot from '../../app/components/FormHoneypot.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImage from '../../app/components/ui/UiImage.vue';
import { isInternalHref, safeHref } from '../../app/utils/links';

type Variant = 'split' | 'details-only' | 'form-only';

const props = defineProps<{ entry: EldraBlockEntry<'contact'> }>();
const { data } = useBlockData(props, 'contact');
const { t } = useI18n();
const isEditing = useEditing();
const forms = useForms();

const uid = useUiId();
const headingId = `contact-heading-${uid}`;
const nameFieldId = `contact-name-${uid}`;
const emailFieldId = `contact-email-${uid}`;
const orderFieldId = `contact-order-${uid}`;
const topicFieldId = `contact-topic-${uid}`;
const messageFieldId = `contact-message-${uid}`;

const variant = computed<Variant>(() => data.value.variant ?? 'split');
const isFormOnly = computed(() => variant.value === 'form-only');
const isSplit = computed(() => variant.value === 'split');
const isDetailsOnly = computed(() => variant.value === 'details-only');

const containerWidth = computed<ContainerWidth>(() => (isFormOnly.value ? 'narrow' : 'content'));

/* ---------------------------------------------------------------------- */
/* Heading / intro                                                         */
/* ---------------------------------------------------------------------- */

const heading = computed(() => authorText(data.value.heading));
const showHeadingHint = computed(() => isEditing.value && heading.value === '');
/** Only in `form-only` (spec: "the h2 stays in the outline but is visually hidden"). */
const hideHeadingVisually = computed(() => isFormOnly.value && (data.value.hideHeading ?? false));
const headingClass =
  'font-heading @tablet:text-h2 text-[1.625rem] leading-[1.15] font-bold tracking-[-0.015em] text-balance';

const intro = computed(() => authorText(data.value.intro));
const hasIntro = computed(() => intro.value !== '');
const showIntroHint = computed(() => isEditing.value && !hasIntro.value);

/* ---------------------------------------------------------------------- */
/* Details column                                                          */
/* ---------------------------------------------------------------------- */

const address = computed(() => authorText(data.value.address));
const hasAddress = computed(() => address.value !== '');

const hours = computed(() =>
  (data.value.hours ?? []).filter(
    (row) => authorText(row.days) !== '' || authorText(row.time) !== ''
  )
);
const hasHours = computed(() => hours.value.length > 0);

const phone = computed(() => authorText(data.value.phone));
const hasPhone = computed(() => phone.value !== '');
/**
 * `safeHref` alone isn't enough to guard against an empty `tel:` destination: `new URL('tel:')`
 * parses without throwing (an empty path is a valid opaque one for a non-special scheme), so a
 * `phone` value with no digits at all (nothing left after stripping everything but digits/`+`, or
 * only a bare `+`) would still pass `safeHref` and render an inert `href="tel:"` link — clickable,
 * announced as a link, and going nowhere. `strippedPhoneDigits` requires at least one real digit;
 * `telHref` is `null` without one, and the template falls back to plain text for the phone row.
 */
const strippedPhoneDigits = computed(() => phone.value.replace(/[^\d+]/g, ''));
const telHref = computed(() =>
  /\d/.test(strippedPhoneDigits.value) ? safeHref(`tel:${strippedPhoneDigits.value}`) : null
);

const email = computed(() => authorText(data.value.email));
const hasEmail = computed(() => email.value !== '');
const mailtoHref = computed(() => safeHref(`mailto:${email.value}`));

const hasDetails = computed(
  () => hasAddress.value || hasHours.value || hasPhone.value || hasEmail.value
);
const showDetailsHint = computed(() => isEditing.value && !isFormOnly.value && !hasDetails.value);

type DetailKind = 'address' | 'hours' | 'phone' | 'email';
const detailRows = computed<{ kind: DetailKind; icon: string; label: string }[]>(() => {
  const rows: { kind: DetailKind; icon: string; label: string }[] = [];
  if (hasAddress.value)
    rows.push({ kind: 'address', icon: 'map-pin', label: t('contact.addressLabel') });
  if (hasHours.value) rows.push({ kind: 'hours', icon: 'clock', label: t('contact.hoursLabel') });
  if (hasPhone.value) rows.push({ kind: 'phone', icon: 'phone', label: t('contact.phoneLabel') });
  if (hasEmail.value) rows.push({ kind: 'email', icon: 'mail', label: t('contact.emailLabel') });
  return rows;
});

/* ---------------------------------------------------------------------- */
/* Map                                                                     */
/* ---------------------------------------------------------------------- */

/** Known map-embed hosts, https only — the local equivalent of
 * `@eldrajs/rich-text`'s `isTrustedEmbedSource` (see file doc). */
const TRUSTED_MAP_EMBED_HOSTS = new Set([
  'google.com',
  'maps.google.com',
  'openstreetmap.org',
  'maps.apple.com',
  'bing.com',
]);

function trustedMapEmbedSrc(value: string | undefined): string | null {
  const trimmed = (value ?? '').trim();
  if (trimmed === '') return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  return TRUSTED_MAP_EMBED_HOSTS.has(url.hostname.replace(/^www\./, '')) ? trimmed : null;
}

const hasMapImage = computed(() => data.value.mapImage != null);
/** Only used when there is no image (spec: "an iframe when only `mapEmbed` is set"). */
const trustedEmbedSrc = computed(() =>
  hasMapImage.value ? null : trustedMapEmbedSrc(data.value.mapEmbed)
);
const hasMapFrame = computed(() => hasMapImage.value || trustedEmbedSrc.value !== null);

const mapNote = computed(() => authorText(data.value.mapNote));
const mapLinkLabel = computed(() => authorText(data.value.mapLinkLabel));
const mapLinkHref = computed(() => safeHref(data.value.mapLinkHref));
const hasMapLink = computed(() => mapLinkLabel.value !== '' && mapLinkHref.value !== null);
const mapLinkAs = computed(() =>
  mapLinkHref.value !== null && isInternalHref(mapLinkHref.value) ? EldraRouterLink : undefined
);
const showMapBar = computed(() => hasMapFrame.value && (mapNote.value !== '' || hasMapLink.value));

/** Spec: "No map fields → no map area." Gated on the frame (image/embed) — the bar attaches to
 * it, so a note/link with no picture to go with is treated as no map (see file doc). */
const hasMapArea = computed(() => !isFormOnly.value && hasMapFrame.value);
const showMapHint = computed(() => isEditing.value && !isFormOnly.value && !hasMapFrame.value);

const mapEmbedTitle = computed(() =>
  address.value !== ''
    ? t('contact.mapTitleWithAddress', { address: address.value.split('\n')[0] ?? '' })
    : t('contact.mapTitle')
);

const MAP_FRAME_CLASS: Partial<Record<Variant, string>> = {
  split: 'aspect-[4/3] min-h-56 @content:aspect-[16/5] @content:min-h-0',
  'details-only': 'aspect-[4/3] min-h-56',
};
const mapFrameClass = computed(() => `relative w-full ${MAP_FRAME_CLASS[variant.value] ?? ''}`);

/* ---------------------------------------------------------------------- */
/* Body grid (details / form / map cells — see file doc)                   */
/* ---------------------------------------------------------------------- */

const GRID_CLASS: Record<Variant, string> = {
  split:
    'flex flex-col gap-12 @content:grid @content:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ' +
    '@content:items-start @content:gap-x-16 @content:gap-y-12',
  'details-only':
    'flex flex-col gap-12 @content:grid @content:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] ' +
    '@content:items-center @content:gap-x-16',
  'form-only': 'flex flex-col gap-8',
};
const bodyGridClass = computed(() => GRID_CLASS[variant.value]);
const hasForm = computed(() => !isDetailsOnly.value);

/* ---------------------------------------------------------------------- */
/* Form                                                                    */
/* ---------------------------------------------------------------------- */

const formTitle = computed(() => authorText(data.value.formTitle) || t('contact.formTitleDefault'));
const showOrderNumber = computed(() => data.value.showOrderNumber ?? false);
const topics = computed(() =>
  (data.value.topics ?? []).filter((item) => authorText(item.label) !== '')
);
const hasTopics = computed(() => topics.value.length > 0);
const topicOptions = computed<SelectOption[]>(() =>
  topics.value.map((item) => ({ value: item.label, label: item.label }))
);

/** The three fields a visitor must fill in, in the order the summary lists them. */
const CHECKED_FIELDS = ['name', 'email', 'message'] as const;

const initialValues = computed<FormValues>(() => ({ topic: topics.value[0]?.label ?? '' }));
/** A new form after "Send another message": re-keyed, so it starts empty and untouched. */
const round = ref(0);

const nameMessages = computed(() => ({ required: t('contact.nameRequiredError') }));
const emailMessages = computed(() => ({
  required: t('contact.emailInvalidError'),
  email: t('contact.emailInvalidError'),
}));
const messageMessages = computed(() => ({ required: t('contact.messageRequiredError') }));

const spam = useFormSpam(computed(() => (hasForm.value ? 'contact' : '')));
const { honeypot, honeypotField, siteKey, turnstileRoot } = spam;
const sending = ref(false);
/** The platform's messages for the fields it refused, under those fields. */
const fieldRefusals = ref<Record<string, string>>({});
/** A refusal that named none of the three fields: the summary's own sentence. */
const serverError = ref(false);
/** The spam check (Turnstile) is on and the visitor has not passed it. */
const challengeError = ref<string | null>(null);
const sent = ref(false);

const summaryRef = ref<HTMLElement | null>(null);
const statusRef = ref<HTMLElement | null>(null);

/** What the summary box says about the form as a whole; the box opens for it with no field error. */
const formMessage = computed(() => {
  if (challengeError.value !== null) return challengeError.value;
  if (!serverError.value) return null;
  return email.value
    ? t('contact.serverError', { email: email.value })
    : t('contact.serverErrorGeneric');
});

function invalidFields(errors: Record<string, string>): (typeof CHECKED_FIELDS)[number][] {
  return CHECKED_FIELDS.filter((field) => errors[field] !== undefined);
}

function summaryTitle(count: number): string {
  return count === 1
    ? t('contact.summaryTitleOne')
    : t('contact.summaryTitleMany', { count: String(count) });
}

const FIELD_IDS: Record<(typeof CHECKED_FIELDS)[number], string> = {
  name: nameFieldId,
  email: emailFieldId,
  message: messageFieldId,
};
const FIELD_LABELS: Record<(typeof CHECKED_FIELDS)[number], string> = {
  name: 'contact.nameLabel',
  email: 'contact.emailFieldLabel',
  message: 'contact.messageLabel',
};

async function focusSummary(): Promise<void> {
  await nextTick();
  summaryRef.value?.focus();
}

function focusField(id: string): void {
  document.getElementById(id)?.focus();
}

async function onSubmit(values: FormValues): Promise<void> {
  serverError.value = false;
  fieldRefusals.value = {};
  challengeError.value = spam.challenge();
  if (challengeError.value !== null) {
    await focusSummary();
    return;
  }
  sending.value = true;

  const text = (key: string): string => String(values[key] ?? '').trim();
  const payload: Record<string, string> = {
    name: text('name'),
    email: text('email'),
    message: text('message'),
  };
  if (showOrderNumber.value && text('orderNumber') !== '')
    payload.orderNumber = text('orderNumber');
  if (hasTopics.value && text('topic') !== '') payload.topic = text('topic');

  const result = await forms.submit('contact', { values: payload, ...spam.signals() });
  sending.value = false;
  // A Turnstile token is single-use, whatever the outcome.
  spam.reset();

  if (!result.ok) {
    const refusals: Record<string, string> = {};
    if (result.reason === 'invalid') {
      // The platform's own message for each field it refused, shown where a local check's would be.
      for (const field of CHECKED_FIELDS) {
        const message = result.errors[field]?.[0];
        if (message !== undefined) refusals[field] = message;
      }
    }
    fieldRefusals.value = refusals;
    // A refusal that named none of the three fields (another field, the form as a whole, or no
    // reason at all) would otherwise leave nothing on screen.
    serverError.value = Object.keys(refusals).length === 0;
    await focusSummary();
    return;
  }

  sent.value = true;
  await nextTick();
  statusRef.value?.focus();
}

async function onSendAnother(): Promise<void> {
  fieldRefusals.value = {};
  serverError.value = false;
  challengeError.value = null;
  honeypot.value = '';
  round.value += 1;
  sent.value = false;
  await nextTick();
  focusField(nameFieldId);
}

/** The receipt never echoes what the visitor typed (no name, no address): it is shown to whoever is at the screen. */
const successText = computed(
  () => authorText(data.value.successText) || t('contact.successTextDefault')
);
</script>

<template>
  <Section background="none" spacing="md" :labelled-by="headingId">
    <Container :width="containerWidth">
      <div class="flex flex-col gap-12">
        <div class="grid gap-3">
          <VisuallyHidden v-if="hideHeadingVisually && heading" as="h2" :id="headingId">{{
            heading
          }}</VisuallyHidden>
          <h2 v-else-if="heading" :id="headingId" :class="headingClass">{{ heading }}</h2>
          <EditorPlaceholder
            v-else-if="showHeadingHint"
            :id="headingId"
            inline
            :label="t('contact.headingHintLabel')"
            :help="t('contact.headingHintHelp')"
          />
          <p v-if="hasIntro" class="text-muted text-body-lg max-w-[42rem]">{{ intro }}</p>
          <EditorPlaceholder
            v-else-if="showIntroHint"
            inline
            :label="t('contact.introHintLabel')"
          />
        </div>

        <div :class="bodyGridClass">
          <!-- Details -->
          <div v-if="hasDetails && !isFormOnly">
            <ul role="list" class="flex flex-col gap-6">
              <li v-for="row in detailRows" :key="row.kind" class="flex gap-4">
                <span
                  class="bg-surface-strong text-text flex size-10 shrink-0 items-center justify-center rounded-md"
                >
                  <EldraIcon :name="row.icon" size="lg" />
                </span>
                <div class="min-w-0 flex-1">
                  <p class="text-label text-text mb-1 font-semibold">{{ row.label }}</p>
                  <p v-if="row.kind === 'address'" class="text-muted text-base whitespace-pre-line">
                    {{ address }}
                  </p>
                  <div
                    v-else-if="row.kind === 'hours'"
                    class="text-muted grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-base"
                  >
                    <template v-for="(item, index) in hours" :key="index">
                      <span>{{ item.days }}</span>
                      <span>{{ item.time }}</span>
                    </template>
                  </div>
                  <Link
                    v-else-if="row.kind === 'phone' && telHref"
                    :href="telHref"
                    variant="inline"
                    >{{ phone }}</Link
                  >
                  <span v-else-if="row.kind === 'phone'">{{ phone }}</span>
                  <Link
                    v-else-if="row.kind === 'email' && mailtoHref"
                    :href="mailtoHref"
                    variant="inline"
                    >{{ email }}</Link
                  >
                  <span v-else-if="row.kind === 'email'">{{ email }}</span>
                </div>
              </li>
            </ul>
          </div>
          <EditorPlaceholder
            v-else-if="showDetailsHint"
            :label="t('contact.detailsHintLabel')"
            :help="t('contact.detailsHintHelp')"
          />

          <!-- Form -->
          <div v-if="hasForm" class="bg-surface @tablet:p-8 rounded-lg p-6">
            <template v-if="!sent">
              <Form
                :key="round"
                layout="two"
                :focus-on-invalid="false"
                :heading="formTitle"
                :heading-level="3"
                :submitting="sending"
                :initial-values="initialValues"
                :api-errors="fieldRefusals"
                :form-errors="formMessage ? [formMessage] : []"
                @submit="onSubmit"
                @invalid="focusSummary"
              >
                <template #errorSummary="{ errors }">
                  <div ref="summaryRef" tabindex="-1">
                    <p v-if="formMessage">{{ formMessage }}</p>
                    <template v-else>
                      <p class="font-semibold">{{ summaryTitle(invalidFields(errors).length) }}</p>
                      <ul class="mt-1 list-disc pl-4">
                        <li v-for="field in invalidFields(errors)" :key="field">
                          <a
                            :href="`#${FIELD_IDS[field]}`"
                            class="underline"
                            @click.prevent="focusField(FIELD_IDS[field])"
                            >{{ t(FIELD_LABELS[field]) }}</a
                          >
                        </li>
                      </ul>
                    </template>
                  </div>
                </template>

                <template #default="{ errors }">
                  <!-- Marked here, not only from the rules, so the prerendered HTML carries the `*`. -->
                  <FieldWrapper
                    :id="nameFieldId"
                    required-mark
                    :label="t('contact.nameLabel')"
                    :error="errors.name"
                  >
                    <FieldInput
                      name="name"
                      autocomplete="name"
                      rules="required"
                      :rule-messages="nameMessages"
                    />
                  </FieldWrapper>

                  <FieldWrapper
                    :id="emailFieldId"
                    required-mark
                    :label="t('contact.emailFieldLabel')"
                    :error="errors.email"
                  >
                    <FieldInput
                      type="email"
                      name="email"
                      autocomplete="email"
                      :rules="EMAIL_RULES"
                      :rule-messages="emailMessages"
                    />
                  </FieldWrapper>

                  <FieldWrapper
                    v-if="showOrderNumber"
                    :id="orderFieldId"
                    :label="t('contact.orderNumberLabel')"
                    optional
                  >
                    <FieldInput
                      name="orderNumber"
                      :placeholder="t('contact.orderNumberPlaceholder')"
                    />
                  </FieldWrapper>

                  <FieldWrapper
                    v-if="hasTopics"
                    :id="topicFieldId"
                    :label="t('contact.topicLabel')"
                  >
                    <FieldSelect name="topic" :options="topicOptions" />
                  </FieldWrapper>

                  <FieldWrapper
                    :id="messageFieldId"
                    required-mark
                    :label="t('contact.messageLabel')"
                    full
                    :error="errors.message"
                  >
                    <FieldTextarea
                      name="message"
                      rules="required"
                      :rule-messages="messageMessages"
                      min-height="8rem"
                      :classes="{ control: '@tablet:min-h-44' }"
                    />
                  </FieldWrapper>

                  <FormHoneypot v-model="honeypot" :name="honeypotField" />
                  <div v-if="siteKey" ref="turnstileRoot" class="@two-col:col-span-2" />
                </template>

                <template #actions>
                  <Button variant="primary" type="submit" size="lg" :label="t('contact.sending')">{{
                    t('contact.sendMessage')
                  }}</Button>
                  <p class="text-muted text-body-sm">{{ t('contact.replyTime') }}</p>
                </template>
              </Form>
            </template>
            <div v-else ref="statusRef" role="status" tabindex="-1" class="grid gap-4 text-center">
              <EldraIcon name="circle-check" size="xl" class="text-success mx-auto" />
              <p class="text-h4 font-heading font-semibold">
                {{ t('contact.successTitle') }}
              </p>
              <p class="text-muted text-base">{{ successText }}</p>
              <Button variant="outline" type="button" class="mx-auto" @click="onSendAnother">{{
                t('contact.sendAnother')
              }}</Button>
            </div>
          </div>

          <!-- Map -->
          <div v-if="hasMapArea" data-part="map" :class="[isSplit && '@content:col-span-2']">
            <div :class="mapFrameClass">
              <UiImage
                v-if="hasMapImage"
                :src="data.mapImage!.url"
                :alt="data.mapImage!.altText ?? ''"
                rounded="lg"
                fill
                :classes="{ frame: 'border-border border' }"
              />
              <iframe
                v-else-if="trustedEmbedSrc"
                :src="trustedEmbedSrc"
                :title="mapEmbedTitle"
                loading="lazy"
                class="border-border h-full w-full rounded-lg border"
              />
              <div
                v-if="showMapBar"
                class="bg-background text-body-sm @tablet:inset-x-4 @tablet:bottom-4 absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md px-3 py-2 shadow-sm"
              >
                <span v-if="mapNote" class="text-muted">{{ mapNote }}</span>
                <Link
                  v-if="hasMapLink"
                  :href="mapLinkHref!"
                  :as="mapLinkAs"
                  variant="standalone"
                  arrow
                  external
                  class="text-body-sm font-semibold"
                  >{{ mapLinkLabel }}</Link
                >
              </div>
            </div>
          </div>
          <EditorPlaceholder
            v-else-if="showMapHint"
            :label="t('contact.mapHintLabel')"
            :help="t('contact.mapHintHelp')"
          />
        </div>
      </div>
    </Container>
  </Section>
</template>
