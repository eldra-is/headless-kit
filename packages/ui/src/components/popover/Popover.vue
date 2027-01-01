<script setup lang="ts">
import {
  Comment,
  Fragment,
  Text,
  cloneVNode,
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  useSlots,
  watch,
  type ComponentPublicInstance,
  type VNode,
} from 'vue';
import { useControllableModel } from '../../composables/useControllableModel';
import { useUiId } from '../../utils/id';
import { usePopover } from '../select/usePopover';
import type { PopoverProps } from './types';
import { useEldraScope } from '../../composables/useEldraScope';

const eldra = useEldraScope();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<PopoverProps>(), {
  modelValue: undefined,
  placement: 'auto',
  offset: undefined,
  viewportPadding: undefined,
  reference: undefined,
  disabled: false,
  haspopup: 'true',
  labelledByTrigger: false,
  openOnArrowDown: false,
  focusOnOpen: false,
  closeOnOutsideClick: true,
  closeOnFocusOutside: undefined,
  closeOnEscape: true,
  returnFocus: true,
  closeWhenTriggerHidden: false,
  exclusive: true,
  matchWidth: undefined,
  ariaLabel: undefined,
  teleport: true,
  classes: undefined,
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  open: [];
  close: [];
}>();

const slots = useSlots();

/** Controlled when the parent binds `v-model`, self-managing when it does not — the same model
 *  every stateful component in this package uses (see `Select`, `Dialog`). */
const model = useControllableModel<boolean>(props, emit, () => false);

const controlId = useUiId('popover');
const panelId = computed(() => `${controlId.value}-panel`);

/** The trigger slot's own DOM node — see this file's own doc comment for why it has to be the real
 *  element rather than `root`. */
const triggerEl = ref<HTMLElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const anchor = computed(() => props.reference ?? null);

const {
  isOpen,
  panelStyle,
  placement: resolvedPlacement,
  teleportTo,
  teleportDisabled,
  open,
  close: closePopup,
  onTriggerPointerDown,
  onTriggerClick,
  focusFirst,
  update,
} = usePopover({
  trigger: triggerEl,
  content: panelEl,
  anchor,
  canOpen: () => !props.disabled,
  placement: () => props.placement,
  offset: () => props.offset,
  padding: () => props.viewportPadding,
  exclusive: () => props.exclusive,
  closeOnOutsideClick: () => props.closeOnOutsideClick,
  closeOnFocusOutside: () => props.closeOnFocusOutside ?? props.closeOnOutsideClick,
  closeOnEscape: () => props.closeOnEscape,
  returnFocus: () => props.returnFocus,
  matchWidth: props.matchWidth,
  teleport: props.teleport,
  // Tab from the trigger walks into the teleported panel; a panel with no tab stops is untouched.
  tabRedirect: true,
  onOpen: () => {
    model.value = true;
    emit('open');
  },
  onClose: () => {
    model.value = false;
    emit('close');
  },
  openFromPointer: () => open(),
  afterOpen: async () => {
    if (!props.focusOnOpen) return;
    await nextTick();
    const panel = panelEl.value;
    if (panel === null) return;
    focusFirst();
    if (!panel.contains(document.activeElement)) panel.focus();
  },
});

/** Close, returning focus to the trigger unless `returnFocus` is off. */
function close(): void {
  closePopup(props.returnFocus);
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) closePopup(false);
  }
);

/**
 * A `v-model` write from outside — a parent's own "Open filters" button elsewhere on the page, or a
 * story opening on mount for a screenshot — opens or closes the popup through the same registry and
 * closing rules a trigger click does. `immediate` so a consumer that starts `modelValue` `true`
 * gets an open popup from the first render, the same as `Dialog`'s `modelValue` does.
 */
watch(
  () => props.modelValue,
  (value) => {
    if (value === undefined) return;
    // Focus goes back only from inside the panel: the caller may have moved it elsewhere on purpose.
    if (value) open();
    else closePopup(props.returnFocus && panelEl.value?.contains(document.activeElement) === true);
  },
  { immediate: true }
);

function toggle(): void {
  if (isOpen.value) close();
  else open();
}

// --- keyboard activation and ArrowDown ----------------------------------------------------------

/** Set by `Enter`/`Space` on the trigger, so the `detail: 0` click they fire counts as a real one. */
let keyboardActivation = false;

function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    keyboardActivation = true;
    return;
  }
  if (event.key === 'ArrowDown' && props.openOnArrowDown && !isOpen.value && !props.disabled) {
    event.preventDefault();
    open();
  }
}

function onClick(event: MouseEvent): void {
  const fromKeyboard = keyboardActivation && event.detail === 0;
  keyboardActivation = false;
  if (fromKeyboard) {
    if (!props.disabled) toggle();
    return;
  }
  onTriggerClick(event);
}

// --- closing once the trigger scrolls out of view ----------------------------------------------

let triggerObserver: IntersectionObserver | null = null;

function unobserveTrigger(): void {
  triggerObserver?.disconnect();
  triggerObserver = null;
}

watch(
  [isOpen, triggerEl, () => props.closeWhenTriggerHidden],
  ([opened, trigger, enabled]) => {
    unobserveTrigger();
    if (!opened || !enabled || trigger === null || typeof IntersectionObserver === 'undefined') {
      return;
    }
    triggerObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry !== undefined && !entry.isIntersecting) closePopup(false);
      },
      { threshold: 0 }
    );
    triggerObserver.observe(trigger);
  },
  { flush: 'post' }
);

onBeforeUnmount(unobserveTrigger);

// --- the trigger's ARIA, wired through the `attrs` slot prop, and its real DOM node --------------

const triggerAttrs = computed(() => ({
  id: controlId.value,
  type: 'button' as const,
  'aria-haspopup': props.haspopup,
  'aria-expanded': isOpen.value ? ('true' as const) : ('false' as const),
  'aria-controls': panelId.value,
  'data-part': 'trigger' as const,
  class: props.classes?.trigger,
  ...(props.disabled ? { disabled: true } : {}),
  onPointerdown: onTriggerPointerDown,
  onClick,
  onKeydown: onTriggerKeydown,
}));

/** `aria-labelledby` from `labelledByTrigger`; a fallthrough `aria-labelledby` still wins. */
const panelLabelledBy = computed(() =>
  props.labelledByTrigger && props.ariaLabel === undefined ? controlId.value : undefined
);

/** Every real vnode of the `trigger` slot's output, in order: a stray whitespace/comment node is
 *  not the trigger, and a fragment (a wrapper component forwarding its own `<slot>` into this one,
 *  or a `v-for`) is looked through rather than skipped. */
function elements(nodes: VNode[]): VNode[] {
  return nodes.flatMap((node) => {
    if (node.type === Fragment) {
      return Array.isArray(node.children) ? elements(node.children as VNode[]) : [];
    }
    return node.type === Comment || node.type === Text ? [] : [node];
  });
}

/** A plain element ref is already an `HTMLElement`; a component ref is unwrapped through `$el`, so
 *  a `<Button>` (or any other single-root component) used as the trigger still gives `usePopover`
 *  a real node to measure, focus and treat as "inside". */
function assignTriggerEl(value: Element | ComponentPublicInstance | null): void {
  if (value === null) {
    triggerEl.value = null;
    return;
  }
  if (value instanceof Element) {
    triggerEl.value = value as HTMLElement;
    return;
  }
  triggerEl.value = (value.$el as HTMLElement | undefined) ?? null;
}

/**
 * A functional-component wrapper, so `<component :is="Trigger" />` re-invokes it on every render
 * instead of Vue diffing a plain vnode value against `is`. Declared once, here, so its identity is
 * stable for the component's lifetime — the same reason `Tooltip`'s own `Trigger` is written this
 * way — which is what lets Vue patch the same underlying trigger element across renders rather than
 * replacing it because "the component at `is`" looked new.
 */
function Trigger(): VNode | null {
  const nodes = slots.trigger?.({ open: isOpen.value, toggle, attrs: triggerAttrs.value }) ?? [];
  const found = elements(nodes);
  const original = found[0];
  if (original === undefined) {
    if (import.meta.env?.DEV && props.reference == null) {
      console.warn('[@eldrajs/ui] <Popover> has no `trigger` slot content to attach itself to.');
    }
    return null;
  }
  if (import.meta.env?.DEV && found.length > 1) {
    console.warn(
      '[@eldrajs/ui] <Popover> `trigger` slot has more than one element; only the first is wired ' +
        'up as the trigger.'
    );
  }
  // `mergeRef: true` (the third argument) so a consumer who also put their own `ref` on the
  // trigger element keeps it — Vue merges the two into one array-form ref instead of losing theirs.
  return cloneVNode(original, { ref: assignTriggerEl }, true);
}

// --- classes -------------------------------------------------------------------------------------

defineExpose({
  /** Open the panel, as a trigger click would. */
  open: () => open(),
  /** Close the panel, as the default slot's `close` would. */
  close,
  toggle,
  /** Reposition now — after a virtual `reference` has moved. */
  update,
});

const panelClass = computed(() => [
  'eldra:z-popover eldra:overflow-hidden eldra:rounded-md eldra:border eldra:shadow-md',
  'eldra:border-[color:var(--eldra-popover-border,var(--eldra-color-border))]',
  'eldra:bg-[color:var(--eldra-popover-background,var(--eldra-color-background))]',
  // No fallback: unset, the panel's colour is inherited exactly as before.
  'eldra:text-[color:var(--eldra-popover-text)]',
  'eldra:animate-eldra-popover-in',
  props.classes?.panel,
]);
</script>

<template>
  <div
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    :data-eldra-slot="eldra.slotHost('trigger')"
    data-part="root"
    class="eldra:contents"
  >
    <component :is="Trigger" />

    <Teleport :to="teleportTo" :disabled="teleportDisabled">
      <div
        v-if="isOpen"
        :data-eldra-slot="eldra.slotHost('default')"
        :id="panelId"
        ref="panelEl"
        data-eldra-ui
        data-section="none"
        :data-eldra-scope="eldra.scope"
        data-part="panel"
        :data-eldra-overlay-owner="panelId"
        :class="panelClass"
        :style="panelStyle"
        :data-placement="resolvedPlacement"
        :aria-label="ariaLabel"
        :aria-labelledby="panelLabelledBy"
        :tabindex="focusOnOpen ? -1 : undefined"
        v-bind="$attrs"
      >
        <slot :close="() => close()" :open="isOpen" :toggle="toggle" />
      </div>
    </Teleport>
  </div>
</template>
