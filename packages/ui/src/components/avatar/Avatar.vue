<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue';
import { initialsFromName } from '../../utils/avatar';
import type { AvatarProps, AvatarSize } from './types';
import { useEldraScope } from '../../composables/useEldraScope';
import { mediaSrcset } from '../../utils/eldraMedia';

const eldra = useEldraScope();

const props = withDefaults(defineProps<AvatarProps>(), {
  src: null,
  name: null,
  size: 'md',
  decorative: true,
  classes: undefined,
});

/**
 * Diameters (spec "Avatar" → Sizes): 2rem/2.5rem/3.5rem/6rem — exact multiples of this package's
 * 0.25rem spacing unit (8/10/14/24), so, like `Icon.vue`'s own `SIZE_CLASS`, these are Tailwind's
 * stock `size-*` scale rather than a per-component variable: there is nothing here that is not
 * already a token-backed utility.
 */
const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: 'eldra:size-8',
  md: 'eldra:size-10',
  lg: 'eldra:size-14',
  xl: 'eldra:size-24',
};

/** Initials type (spec "Avatar" → Sizes, "Initials (38% of diameter)" column) — see the
 * `text-avatar-initials-*` utilities in `tailwind.css` for why each size is a per-component
 * variable rather than a class-level arbitrary value. */
const INITIALS_TEXT_CLASS: Record<AvatarSize, string> = {
  sm: 'eldra:text-avatar-initials-sm',
  md: 'eldra:text-avatar-initials-md',
  lg: 'eldra:text-avatar-initials-lg',
  xl: 'eldra:text-avatar-initials-xl',
};

/** The user-icon fallback's size (spec "Avatar" → Sizes: "Icon: 1.5rem in lg (scale
 * proportionally)") — see the `eldra-avatar-icon-*` utilities in `tailwind.css`. */
const ICON_SIZE_CLASS: Record<AvatarSize, string> = {
  sm: 'eldra:eldra-avatar-icon-sm',
  md: 'eldra:eldra-avatar-icon-md',
  lg: 'eldra:eldra-avatar-icon-lg',
  xl: 'eldra:eldra-avatar-icon-xl',
};

/** Each size's box in CSS pixels, as `sizes` for a `srcset` the kit builds from Eldra media. */
const AVATAR_PX: Record<AvatarSize, string> = {
  sm: '32px',
  md: '40px',
  lg: '56px',
  xl: '96px',
};

/** The avatar's `srcset`: the caller's own, or the Eldra media host's sizes. */
const resolvedSrcset = computed(() =>
  mediaSrcset(
    resolvedSrc.value,
    typeof props.src === 'object' ? props.src?.srcset : undefined,
    typeof props.src === 'object' ? props.src?.width : undefined
  )
);

/** `AvatarProps.src` accepts the same shorthand `ImageMedia['src']` is — a bare URL string — so a
 * caller with nothing but a photo URL does not have to wrap it in an object first. */
const resolvedSrc = computed<string | undefined>(() => {
  if (!props.src) return undefined;
  return typeof props.src === 'string' ? props.src : props.src.src;
});

/**
 * Image error fallback (API contract: "listen to the `<img>` `error` event and fall back to
 * initials/icon"). Reset whenever `src` itself changes, so a previously broken image does not
 * keep a freshly-set working one stuck on the fallback.
 */
const imageErrored = ref(false);
watch(resolvedSrc, () => {
  imageErrored.value = false;
});
function onImageError(): void {
  imageErrored.value = true;
}

/** Fallback order (spec "Avatar" → Acceptance criteria): image → initials → user icon. */
const showImage = computed(() => Boolean(resolvedSrc.value) && !imageErrored.value);
const initials = computed(() => (props.name ? initialsFromName(props.name) : ''));
const showInitials = computed(() => !showImage.value && initials.value.length > 0);

if (import.meta.env?.DEV) {
  /**
   * Spec "Avatar" → Properties, `decorative` row: `false` is "for a standalone avatar: it gets
   * `role="img"` and `aria-label` = name" — with no `name` there is nothing to put in that label,
   * and the avatar announces as an unlabelled image (WCAG 1.1.1/4.1.2), the same gap `Image.vue`
   * warns about for a missing `alt`.
   */
  watchEffect(() => {
    if (!props.decorative && !props.name) {
      console.warn(
        '[@eldrajs/ui] <Avatar :decorative="false"> has no `name`. A standalone avatar needs one ' +
          'to set `aria-label`, or it announces as an unlabelled image (WCAG 1.1.1, 4.1.2).'
      );
    }
  });
}

/**
 * Spec "Avatar" → Accessibility, 1.1.1: printed next to a name (the default, `decorative: true`)
 * → `aria-hidden="true"`, nothing else. Standalone (`decorative: false`) → `role="img"`,
 * `aria-label` set to the name. The initials/icon parts are always `aria-hidden` themselves (see
 * the template) — the accessible name, when there is one, lives on the root alone.
 */
const rootAria = computed(() =>
  props.decorative
    ? { role: undefined, 'aria-hidden': 'true' as const, 'aria-label': undefined }
    : { role: 'img' as const, 'aria-hidden': undefined, 'aria-label': props.name ?? undefined }
);

const rootClass = computed(() => [
  'eldra:relative eldra:inline-flex eldra:shrink-0 eldra:items-center eldra:justify-center eldra:overflow-hidden eldra:rounded-full eldra:bg-surface-strong',
  SIZE_CLASS[props.size],
]);
const imageClass = computed(() => [
  'eldra:block eldra:h-full eldra:w-full eldra:object-cover',
  props.classes?.image,
]);
const initialsClass = computed(() => [
  'eldra:text-text eldra:select-none',
  INITIALS_TEXT_CLASS[props.size],
  props.classes?.initials,
]);
const iconClass = computed(() => [
  'eldra:text-text',
  ICON_SIZE_CLASS[props.size],
  props.classes?.icon,
]);
</script>

<template>
  <span
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="rootClass"
    v-bind="rootAria"
  >
    <img
      v-if="showImage"
      data-part="image"
      :class="imageClass"
      :src="resolvedSrc"
      :srcset="resolvedSrcset"
      :sizes="resolvedSrcset ? AVATAR_PX[size] : undefined"
      alt=""
      aria-hidden="true"
      @error="onImageError"
    />
    <span v-else-if="showInitials" data-part="initials" :class="initialsClass" aria-hidden="true">
      {{ initials }}
    </span>
    <svg
      v-else
      data-part="icon"
      :class="iconClass"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0 -4 3 -7 7 -7s7 3 7 7" />
    </svg>
  </span>
</template>
