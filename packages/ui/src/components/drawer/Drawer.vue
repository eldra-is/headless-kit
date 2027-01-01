<script setup lang="ts">
/**
 * A modal side sheet for long content (design spec "Drawer", lines 3701-3835): the cart, filters
 * and quick view slide in from the right, the mobile menu from the left. Use a `Dialog` for a
 * single short decision instead, and a `Toast` — not this — to confirm "Added to cart" unless the
 * shopper asked to see the cart.
 *
 * Built on `useDialog`, the same shared "Modal dialogs" contract `Dialog` uses: native `<dialog>`
 * + `showModal()`, no `role="dialog"`, no custom focus trap, nested modals allowed with `Esc`/a
 * backdrop click acting only on the topmost one (`Dialog` and `Drawer` share the one `dialogStack`
 * stack — operator override, see the README's Deviations entry), the page behind inert and not
 * scrolling, `Esc` always closing the top, a backdrop click closing the top (the spec gives
 * `Drawer` no `dismissable` prop at all — unlike `Dialog`, a drawer's backdrop click always closes
 * it, when it is the topmost dialog). See `useDialog`'s own doc comment for the full contract; this
 * file only draws the anatomy, the per-side slide and full-screen mobile variant, and the one
 * behaviour `Dialog` does not need: which control gets initial focus differs by `side` (below).
 */
import { computed, ref, useSlots, watch } from 'vue';
import { useControllableModel } from '../../composables/useControllableModel';
import { useDialog } from '../../composables/useDialog';
import { useMessages } from '../../composables/useMessages';
import { useUiId } from '../../utils/id';
import type { DrawerProps } from './types';
import { useDrawerDrag } from './useDrawerDrag';
import { useEldraScope } from '../../composables/useEldraScope';

const eldra = useEldraScope();

const props = withDefaults(defineProps<DrawerProps>(), {
  modelValue: undefined,
  side: 'right',
  title: undefined,
  ariaLabel: undefined,
  count: undefined,
  width: undefined,
  mobileSheet: false,
  swipe: true,
  closable: true,
  messages: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  /** Fires when `Esc` is pressed (the native `cancel` event), before the drawer actually closes. */
  cancel: [];
  /** Fires after the drawer has closed, with how: `"escape"`, `"backdrop"`, `"button"`, `"swipe"`
   *  (dragged off its edge), `"programmatic"` (a parent set `modelValue` to `false` directly), or
   *  whatever a consumer passed to the exposed `close(returnValue)` method. */
  close: [reason: string];
}>();

if (import.meta.env?.DEV && props.title === undefined && props.ariaLabel === undefined) {
  console.warn(
    '[@eldrajs/ui] Drawer has neither a title nor an ariaLabel, so it has no accessible name. ' +
      'Set title (a visible heading) or ariaLabel (the menu drawer: ariaLabel="Menu").'
  );
}

const slots = useSlots();
const m = useMessages(() => props.messages);

/** Controlled when the parent binds `v-model`, self-managing when it does not — the same model
 *  every stateful component in this package uses. */
const model = useControllableModel<boolean>(props, emit, () => false);

const dialogEl = ref<HTMLDialogElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const bodyEl = ref<HTMLElement | null>(null);
const closeButtonEl = ref<HTMLElement | null>(null);

const titleId = useUiId('drawer-title');

/**
 * Spec "Drawer" → Variants, Initial focus column: the right side (cart, filters, quick view)
 * focuses the close button by default — unlike `Dialog`'s own rule, which never picks the close
 * button while a better candidate exists — "unless a control is marked `autofocus`", which wins
 * when present. The left side (the mobile menu) gets no override here: `undefined` falls through
 * to `useDialog`'s own default (the first focusable that is not `[data-part="close"]`), which is
 * already "the first link in the menu" as long as the menu's nav is the body's first content —
 * exactly the anatomy this component draws.
 *
 * Reads `model.value` for no reason other than to force a fresh DOM query every time the drawer
 * opens (a `computed` with no reactive dependency of its own would cache its first answer
 * forever); the query itself is intentionally not reactive to DOM mutations, only to open/close.
 */
const initialFocus = computed<HTMLElement | null>(() => {
  void model.value;
  if (props.side !== 'right') return null;
  const el = dialogEl.value;
  if (el === null) return null;
  // Without a close button (`closable: false`) this is null, and `useDialog` picks the first control.
  return el.querySelector<HTMLElement>('[autofocus]') ?? closeButtonEl.value;
});

const { close, isTop } = useDialog({
  open: model,
  setOpen: (next) => {
    model.value = next;
  },
  dialog: dialogEl,
  initialFocus,
  onCancel: () => emit('cancel'),
});

const drag = useDrawerDrag({
  dialog: dialogEl,
  panel: panelEl,
  body: bodyEl,
  side: () => props.side,
  sheet: () => props.mobileSheet,
  enabled: () => props.swipe,
  dismiss: () => close('swipe'),
});

// A swipe leaves the panel's exit offset on the root so it leaves from where it was let go; the
// next opening starts from the usual entrance again.
watch(model, (open) => {
  if (open) drag.reset();
});

/** The one place the public `close` event is emitted, for every closing route at once — see
 *  `Dialog.vue`'s own comment on this exact pattern, including the `"programmatic"` reason a plain
 *  external close (a parent setting `modelValue` to `false` directly) now reads. */
function onNativeClose(): void {
  emit('close', dialogEl.value?.returnValue || 'escape');
}

function onCloseClick(): void {
  close('button');
}

/** So a consumer can close the drawer with an action value of their own via a template ref —
 *  `<Drawer ref="drawerRef">` then `drawerRef.value.close('checkout')` — the same mechanism
 *  `Dialog` exposes. */
defineExpose({ close, isTop });

/** The name this drawer gives itself: its visible `title`, else `ariaLabel` (spec "Drawer" →
 *  Accessibility: "Cart: `aria-labelledby`. Menu: `aria-label="Menu"`"). Also what the close
 *  button's own accessible name is built from ("Close cart", "Close menu", "Close filters"). */
const accessibleName = computed(() => props.title ?? props.ariaLabel);

const closeLabel = computed(() => {
  const name = accessibleName.value;
  return name === undefined ? m.value.close : m.value.closeDrawer(name);
});

/**
 * The root `<dialog>`: transparent and full-viewport, unlike `Dialog`'s own root (centred by the
 * UA's own `margin: auto`). A drawer docks its panel to one edge instead, so the UA's centring is
 * overridden outright (`inset-0 m-0 h-full w-full max-w-none`) and a flex row aligns the (only)
 * child panel to `side` — `justify-end`/`justify-start`, not a per-side inset, so the same panel
 * markup works for both without swapping which physical side it reads its position from.
 *
 * The motion is `eldra-drawer-motion` (see its comment in `utilities.css`): the panel slides a
 * short way in from its edge and fades, the backdrop fades, and closing plays the same in reverse.
 * It moves the panel, never this root, so a fixed descendant keeps the viewport as its containing
 * block. With `mobileSheet`, below 48rem the root becomes a column that sets the panel on the
 * bottom edge and `eldra-drawer-sheet` turns the slide into a rise from below.
 *
 * `hidden open:flex`, not a bare `flex` (fix, from the operator's own finding — see `Dialog`'s
 * own rootClass comment for the full mechanism): a bare `flex` here is exactly what left a closed
 * `Drawer` sitting on screen, panel and all, instead of vanishing — the UA's own `display: none`
 * for a closed `<dialog>` loses to *any* author `display` utility regardless of specificity, so
 * `flex` alone painted the box even with the `open` attribute gone.
 */
const rootClass = computed(() => [
  // No explicit height: `inset-0` pins the top and the bottom and the dialog stretches between
  // them (`h-auto` overrides the user agent's `fit-content`), which on a phone is the visible
  // area whether or not the browser's toolbar is showing. `100%` measured the layout viewport,
  // which keeps a collapsed toolbar's height, so a pinned foot sat under the toolbar; `100dvh`
  // undershoots in a desktop browser's device emulation and left a strip of page below the foot.
  'eldra:fixed eldra:inset-0 eldra:m-0 eldra:hidden eldra:open:flex eldra:h-auto eldra:max-h-none eldra:w-full eldra:max-w-none eldra:border-0 eldra:bg-transparent eldra:p-0 eldra:text-text',
  props.side === 'left' ? 'eldra:justify-start' : 'eldra:justify-end',
  // `clip`, not `hidden`: the panel sliding in from past an edge overflows the root, and a root
  // that can scroll is scrolled by the initial focus and by a drag, shifting the panel.
  'eldra:overflow-clip eldra:backdrop:bg-overlay eldra:focus:outline-none eldra:eldra-drawer-motion',
  props.mobileSheet && 'eldra:eldra-drawer-sheet eldra:max-md:flex-col eldra:max-md:justify-end',
]);

/**
 * The visible sheet (spec "Drawer" → Sizes): full viewport height pinned to its edge, the width
 * variable clamp (`eldra-drawer-width`, which also carries the full-screen-below-48rem-viewport
 * media query — see its own comment in `tailwind.css`), radius none, `shadow-md`, and a 1px
 * `border` on the *inner* edge only — the left edge for a right drawer, the right edge for a left
 * one, since the outer edge is the viewport boundary itself — and none below 48rem, where the
 * sheet covers the screen and that edge is the viewport's too.
 */
const panelClass = computed(() => [
  'eldra:flex eldra:h-full eldra:max-h-full eldra:min-w-0 eldra:flex-col eldra:bg-background eldra:text-text eldra:shadow-md',
  'eldra:eldra-drawer-width',
  props.side === 'left'
    ? 'eldra:border-r eldra:border-border eldra:max-md:border-r-0'
    : 'eldra:border-l eldra:border-border eldra:max-md:border-l-0',
  props.mobileSheet &&
    'eldra:max-md:h-auto eldra:max-md:eldra-drawer-sheet-height eldra:max-md:border-t eldra:max-md:rounded-t-[var(--eldra-drawer-sheet-radius,var(--eldra-radius-xl))]',
  // A finger swiping sideways reaches the drawer instead of the browser; scrolling and zoom stay.
  props.swipe &&
    (props.mobileSheet
      ? 'eldra:md:touch-pan-y eldra:md:touch-pinch-zoom'
      : 'eldra:touch-pan-y eldra:touch-pinch-zoom'),
  props.classes?.panel,
]);

/**
 * The sheet's grab handle: a short bar centred above the header, below 48rem only. Decorative to
 * assistive technology (the close button and `Esc` close it); its row, with the header below it,
 * is where the sheet is dragged, so neither lets the browser take the touch for a scroll.
 */
const handleClass = computed(() => [
  'eldra:flex eldra:shrink-0 eldra:cursor-grab eldra:touch-none eldra:justify-center eldra:pt-2 eldra:pb-1 eldra:md:hidden',
  props.classes?.handle,
]);
const handleBarClass =
  'eldra:block eldra:h-1 eldra:w-9 eldra:rounded-full eldra:bg-[var(--eldra-drawer-handle-color,var(--eldra-color-border-strong))]';

/** `--eldra-drawer-width` from the `width` prop, left unset so the utility's own literal default
 *  (28rem) applies when the prop is omitted. */
const panelStyle = computed(() =>
  props.width === undefined ? undefined : { '--eldra-drawer-width': props.width }
);

const headerClass = computed(() => [
  'eldra:flex eldra:shrink-0 eldra:items-center eldra:gap-4 eldra:border-b eldra:border-border',
  'eldra:eldra-drawer-header-height eldra:eldra-drawer-gutter eldra:eldra-drawer-header-top eldra:eldra-drawer-header-bottom',
  // A sheet sits below the page's top edge, so it needs no safe-area padding there: the handle
  // row above the header is its top.
  props.mobileSheet && 'eldra:max-md:min-h-0 eldra:max-md:pt-1 eldra:max-md:touch-none',
  props.swipe && 'eldra:select-none',
  props.classes?.header,
]);

/** A plain layout spacer, not a named part: `flex-1` so it claims every pixel the title does not
 *  need, which is what pushes the close button to the row's end even when there is no `title` to
 *  share the row with (the menu drawer, `ariaLabel` only) — simpler than an `ms-auto` on the close
 *  button itself, which this package avoids combining with a physical `m-*`/`-m-*` utility on the
 *  same element (a logical margin and the `margin` shorthand can resolve to the same edge, and
 *  which one wins is a stylesheet-order question neither utility's class name reveals). */
const titleAreaClass = 'eldra:min-w-0 eldra:flex-1';

const titleClass = computed(() => [
  'eldra:min-w-0 eldra:text-drawer-title eldra:text-text',
  props.classes?.title,
]);

const countClass = computed(() => ['eldra:text-muted eldra:font-normal', props.classes?.count]);

/**
 * Spec "Drawer" → States, Close button row, and Sizes: "2.5rem square ghost icon button, 2.75rem
 * below 48rem" — the same viewport edge the full-screen variant measures (`max-md:`, not a
 * container query). Positioned at the header's end by `titleAreaClass`'s `flex-1` spacer, not a
 * margin of its own — otherwise the same design as `Dialog`'s own close button (ghost hover/active
 * fills, `eldra-focus`, `cursor-pointer`; see that file's comment for why the "moves down 1px"
 * active state is a 2% scale instead of a translate).
 */
const closeClass = computed(() => [
  'eldra:inline-flex eldra:size-10 eldra:max-md:size-11 eldra:shrink-0 eldra:cursor-pointer eldra:items-center eldra:justify-center eldra:rounded-sm',
  'eldra:text-text eldra:eldra-focus',
  'eldra:hover:bg-[color-mix(in_oklab,var(--eldra-color-text),transparent_94%)]',
  'eldra:active:scale-[0.98] eldra:active:bg-[color-mix(in_oklab,var(--eldra-color-text),transparent_89%)]',
  props.classes?.close,
]);

const bodyClass = computed(() => [
  'eldra:min-h-0 eldra:flex-1 eldra:overflow-y-auto eldra:pt-6 eldra:eldra-drawer-gutter eldra:eldra-drawer-body-bottom',
  props.classes?.body,
]);

const footerClass = computed(() => [
  'eldra:flex eldra:shrink-0 eldra:flex-wrap eldra:items-center eldra:gap-3 eldra:border-t eldra:border-border eldra:bg-background eldra:pt-5',
  'eldra:eldra-drawer-gutter eldra:eldra-drawer-footer-bottom',
  props.classes?.footer,
]);
</script>

<template>
  <dialog
    ref="dialogEl"
    data-eldra-ui
    data-section="none"
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="rootClass"
    :aria-labelledby="title ? titleId : undefined"
    :aria-label="!title ? ariaLabel : undefined"
    :data-side="side"
    @close="onNativeClose"
  >
    <div
      ref="panelEl"
      data-part="panel"
      data-drawer-panel
      :class="panelClass"
      :style="panelStyle"
      @pointerdown="drag.onPointerDown"
    >
      <div v-if="mobileSheet" data-part="handle" aria-hidden="true" :class="handleClass">
        <span :class="handleBarClass" />
      </div>
      <div data-part="header" :class="headerClass">
        <div :data-eldra-slot="eldra.slotHost('header')" :class="titleAreaClass">
          <h2
            v-if="title"
            :data-eldra-scope="eldra.scope"
            :id="titleId"
            data-part="title"
            :class="titleClass"
          >
            {{ title }}
            <span v-if="count != null" data-part="count" :class="countClass">({{ count }})</span>
          </h2>
          <slot name="header" />
        </div>
        <button
          v-if="closable"
          ref="closeButtonEl"
          type="button"
          data-part="close"
          :class="closeClass"
          :aria-label="closeLabel"
          @click="onCloseClick"
        >
          <!-- Tabler's `x`, 1.75 stroke, matching Dialog's own close button. -->
          <svg
            class="eldra:size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M18 6l-12 12" />
            <path d="M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div
        ref="bodyEl"
        :data-eldra-slot="eldra.slotHost('default')"
        data-part="body"
        :class="bodyClass"
        @touchstart="drag.onTouchStart"
        @touchmove="drag.onTouchMove"
        @touchend="drag.onTouchEnd"
        @touchcancel="drag.onTouchEnd"
      >
        <slot />
      </div>

      <div
        v-if="slots.footer"
        :data-eldra-slot="eldra.slotHost('footer')"
        data-part="footer"
        :class="footerClass"
      >
        <slot name="footer" />
      </div>
    </div>
  </dialog>
</template>
