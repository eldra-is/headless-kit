<script setup lang="ts">
import {
  Comment,
  Fragment,
  Text,
  computed,
  inject,
  onMounted,
  ref,
  useAttrs,
  h,
  useSlots,
  watchPostEffect,
  type FunctionalComponent,
  type VNode,
} from 'vue';
import { useControllableModel } from '../../composables/useControllableModel';
import { useMessages } from '../../composables/useMessages';
import { joinIds, useUiId } from '../../utils/id';
import { mergeClass } from '../../utils/mergeClass';
import { FIELD_KEY } from '../field-wrapper/context';
import FieldError from '../field-wrapper/FieldError.vue';
import RequiredMark from '../field-wrapper/RequiredMark.vue';
import VisuallyHidden from '../visually-hidden/VisuallyHidden.vue';
import type { CheckboxProps, CheckboxSize } from './types';
import { useEldraScope } from '../../composables/useEldraScope';
import { SECTION_QUIET_TEXT, SECTION_TEXT } from '../../utils/sectionText';

const eldra = useEldraScope();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<CheckboxProps>(), {
  modelValue: undefined,
  indeterminate: false,
  value: undefined,
  name: undefined,
  size: 'md',
  hint: undefined,
  // Undefined, not false: these three fall back to the field wrapper's context, where `false`
  // would be an answer rather than "no opinion" (see Input.vue).
  invalid: undefined,
  required: undefined,
  requiredMark: false,
  error: undefined,
  disabled: false,
  controls: undefined,
  id: undefined,
  describedBy: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  'update:modelValue': [checked: boolean];
  /** Spec "Checkbox" → Events: "`change`: fires with the new `checked` boolean." */
  change: [checked: boolean];
}>();

const slots = useSlots();
const attrs = useAttrs();

/** See Input.vue for the field-context rationale: any explicit prop wins over the wrapper. */
const field = inject(FIELD_KEY, null);

/**
 * Whether a `FieldWrapper` around this box already names it with a `<label for>` (see
 * `FieldContext.labelsControl`). Only when the box has no `id` of its own: with one, the wrapper's
 * `for` points somewhere else and cannot reach this control, so the box keeps its own label.
 *
 * It decides the root element. A `Checkbox` is normally a `<label>`, which is what makes the whole
 * row — box, text and hint — the click target. When it is already labelled from outside, a second
 * `<label>` would give one control two of them (`form-field-multiple-labels`) and an accessible
 * name assembled out of both, so the root is a plain `<span>` instead. The drawn box stays
 * clickable either way, because the control itself covers it (see `CONTROL` below).
 */
const isNamedByField = computed(
  () =>
    props.id === undefined && field?.value.labelsControl === true && field.value.labelled !== false
);

/**
 * The id. Taken from the field context only when that context comes from a wrapper that labels its
 * control: a `group` wrapper puts that same id on its own `<fieldset>`, so a control inside it that
 * adopted it would put one id on two elements.
 */
const controlId = useUiId(
  'checkbox',
  () => props.id ?? (field?.value.labelsControl === true ? field.value.id : undefined)
);
/**
 * `aria-describedby` (spec "Actions and forms" → the Field wrapper): **own ids first, then the
 * field context's.** The prop adds to the wrapper's error/help ids, it never replaces them — a
 * `<FieldWrapper error="…">` still describes its error when the control is given a `describedBy`
 * of its own. `joinIds` dedupes and drops the attribute when there is nothing to say.
 */
const errorId = computed(() => `${controlId.value}-error`);
const hasError = computed(() => Boolean(props.error));
const describedBy = computed(() =>
  joinIds(hasError.value && errorId.value, props.describedBy, field?.value.describedBy)
);
const isInvalid = computed(
  () => props.invalid ?? (hasError.value || undefined) ?? field?.value.invalid ?? false
);
const m = useMessages();
const isRequired = computed(() => props.required ?? field?.value.required ?? false);

const controlRef = ref<HTMLInputElement | null>(null);

/** Controlled when the parent binds `modelValue`, self-managing when it does not. */
const model = useControllableModel<boolean>(props, emit, () => false);

/**
 * Writes the two states the DOM owns but Vue's template bindings cannot keep honest.
 *
 * `indeterminate` (spec "Checkbox" → Accessibility: "Indeterminate is exposed as 'mixed' (native
 * `indeterminate`)") is a *property*, not an attribute, so there is nothing for a binding to set.
 *
 * `checked` needs re-asserting because activating a checkbox changes the element before any
 * event is dispatched: a controlled parent that refuses the change leaves `modelValue` exactly as
 * it was, Vue's own bound value therefore never changes, and Vue patches nothing — so the box
 * would stay visibly ticked against a model that says it is not. Writing the model back onto the
 * element is what makes "the parent is the single source of truth" true for a native control.
 *
 * `watchPostEffect` tracks both and runs after every render the mounted component does, so a
 * change from any direction lands; `onChange` calls it directly as well, for the case where
 * nothing Vue can see has changed at all. (Activating a box also clears `indeterminate` in the
 * browser, which is the other half of that case: the caller recomputes an indeterminate parent
 * from its children *after* the change, exactly as the spec's Behaviour section describes.)
 */
function syncElement(): void {
  const el = controlRef.value;
  if (!el) return;
  el.checked = model.value;
  el.indeterminate = props.indeterminate;
}
watchPostEffect(syncElement);

/** The two states that fill the box and show a mark (spec "Checkbox" → States). */
const isMarked = computed(() => props.indeterminate || model.value);

const hasHint = computed(() => props.hint !== undefined || slots.hint !== undefined);

/**
 * Spec "Checkbox" → Anatomy and Sizes. The row is a two-column grid rather than a flex row: the
 * box takes column 1, the label text column 2, and the hint sits in column 2 of the next row, so
 * it lines up under the label exactly as the anatomy draws it — with no wrapper element around
 * the two of them that would be neither a part nor invisible to layout.
 *
 * `target-min` is the spec's own note against the row's 1.5rem minimum height ("The whole label is
 * the target, so even a one-word option is at least 1.5rem tall"), which is WCAG 2.5.8.
 * `gap-x-2.5` is the 0.625rem box-to-text gap, `gap-y-0.5` the hint's own line spacing.
 */
const ROOT = 'eldra:group eldra:grid eldra:max-w-full eldra:gap-y-0.5 eldra:target-min';
const ROOT_COLUMNS = 'eldra:grid-cols-[auto_1fr] eldra:gap-x-2.5';
const ROOT_INLINE = 'eldra:w-fit eldra:items-start';

/**
 * Spec "Checkbox" → Sizes: box 1.125rem "nudged 0.1875rem down to align with the first text line"
 * at md, 1.5rem "top-aligned" at lg. `--spacing` is 0.25rem, so `size-4.5` is 1.125rem, `size-6`
 * is 1.5rem and `mt-0.75` is the 0.1875rem nudge. A 1.5rem box on a 1.5rem line needs none.
 */
const BOX_SIZE: Record<CheckboxSize, string> = {
  md: 'eldra:size-4.5 eldra:mt-0.75',
  lg: 'eldra:size-6',
};

/**
 * The drawn box (spec "Checkbox" → Anatomy: "a native `<input type="checkbox">` with custom
 * appearance"). The input itself is invisible *inside* this element, which is what makes
 * `eldra-focus-proxy` — `:has(:focus-visible)` — draw the one focus ring around the shape a
 * keyboard user can actually see. That is the focus-ring foundation's "Proxy focus" rule.
 *
 * There is deliberately no `transition-*`/`duration-*` utility here: `eldra-focus` owns this
 * element's transition list, including the `duration-fast` background and border-colour fade the
 * spec's Behaviour section asks for. See `src/styles/tailwind.css`.
 */
const BOX =
  'eldra:relative eldra:inline-flex eldra:shrink-0 eldra:items-center eldra:justify-center ' +
  'eldra:rounded-[var(--eldra-checkbox-radius,var(--eldra-radius-sm))] eldra:eldra-focus eldra:eldra-focus-proxy';

/**
 * States (spec "Checkbox" → States). Driven from the component's own state rather than from CSS
 * `:checked`/`:indeterminate` variants, for the reason Input.vue gives: a dead or invalid box must
 * not be able to win its live colours back through a variant that happens to be generated later in
 * the stylesheet. Only `:hover` — which nothing here can express in JavaScript — is a variant, and
 * it is written only into the two states that have a hover.
 */
const UNCHECKED =
  'eldra:bg-background eldra:border-border-strong eldra:group-hover:border-text eldra:eldra-checkbox-border';
const CHECKED = 'eldra:bg-primary eldra:border-primary eldra:eldra-checkbox-border';
/** Spec "Checkbox" → States, Error: `background` fill and a **2px** `danger` border. */
const INVALID =
  'eldra:bg-background eldra:border-danger eldra:group-hover:border-danger eldra:eldra-checkbox-border-invalid';
/**
 * The error row of the spec's States table describes an *unchecked* box — that is the required
 * consent it is written for. A box that is checked or indeterminate keeps its `primary` fill and
 * tells the error by the 2px `danger` boundary alone: the mark is `primary-contrast`, so a
 * `background` fill would draw it in the page's own colour and the tick would simply disappear.
 * "Checked differs by fill and tick shape, not only colour" (Accessibility) has to stay true in
 * every state, error included.
 */
const INVALID_MARKED =
  'eldra:bg-primary eldra:border-danger eldra:group-hover:border-danger eldra:eldra-checkbox-border-invalid';
const DISABLED =
  'eldra:bg-surface-strong eldra:border-border eldra:border-dashed eldra:eldra-checkbox-border';
const DISABLED_CHECKED = 'eldra:bg-muted eldra:border-muted eldra:eldra-checkbox-border';

/**
 * A disabled box drops the danger boundary and keeps `aria-invalid` — the same reading as Input
 * and Textarea: the field is still invalid, it just cannot be corrected here, so it shows the dead
 * boundary rather than an actionable one.
 */
const boxState = computed(() => {
  if (props.disabled) return isMarked.value ? DISABLED_CHECKED : DISABLED;
  if (isMarked.value) return isInvalid.value ? INVALID_MARKED : CHECKED;
  return isInvalid.value ? INVALID : UNCHECKED;
});

/** Whether slot output draws anything: a `v-if`'d-out label leaves only a comment node. */
function hasContent(nodes: VNode[]): boolean {
  return nodes.some((node) => {
    if (node.type === Comment) return false;
    if (node.type === Text) return String(node.children ?? '').trim() !== '';
    if (node.type === Fragment)
      return Array.isArray(node.children) && hasContent(node.children as VNode[]);
    return true;
  });
}

/**
 * Whether there is a label to lay out. Read during render (the root's class and the label's
 * `v-if`), never in a `computed`, because it calls the slot. Without a label and a hint the row is
 * the box alone: no label column, no box-to-text gap, so the control is as wide as its box (and
 * `target-min`). Such a box takes its name from an `aria-label` on it, or from a `FieldWrapper`.
 */
function isLabelled(): boolean {
  return hasHint.value || hasContent(slots.default?.() ?? []);
}

const BOX_ONLY = 'eldra:grid-cols-[auto] eldra:gap-x-0';

// ListFacet's full-width rows override the root.
function rootClass(labelled: boolean): string {
  return mergeClass(
    [
      ROOT,
      labelled ? ROOT_COLUMNS : BOX_ONLY,
      ROOT_INLINE,
      props.disabled ? 'eldra:cursor-not-allowed' : 'eldra:cursor-pointer',
    ],
    attrs.class
  );
}

/** Every attribute but `class` lands on the control; `class` styles the root. */
function controlAttrs(): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...attrs };
  delete rest.class;
  return rest;
}

if (import.meta.env?.DEV) {
  onMounted(() => {
    const el = controlRef.value;
    if (el === null || isNamedByField.value) return;
    if (attrs['aria-label'] !== undefined || attrs['aria-labelledby'] !== undefined) return;
    if ([...(el.labels ?? [])].some((label) => label.textContent?.trim())) return;
    console.warn(
      '[@eldrajs/ui] <Checkbox> has no label, so its box has no accessible name. Give it a ' +
        'label in the default slot, or an `aria-label` for a box drawn on its own.'
    );
  });
}

/**
 * The control itself, stretched over the drawn box rather than `sr-only` in a corner of it.
 *
 * It is still a real `<input type="checkbox">`, and `opacity: 0` hides it from sight exactly as
 * `sr-only` did; being inside the box is what lets `eldra-focus-proxy` (`:has(:focus-visible)`)
 * draw the ring on the shape a keyboard user can see. The difference is that it stays
 * **hit-testable**. A 1px clipped input is not, so the drawn box used to be clickable only through
 * the `<label>` around it — and a box named by a `FieldWrapper` has no label of its own to click
 * through. Covering the box with the control makes the box the target in both arrangements, and a
 * click on it is a click on the control rather than a label forwarding one.
 */
const CONTROL =
  'eldra:absolute eldra:inset-0 eldra:m-0 eldra:size-full eldra:cursor-pointer eldra:appearance-none eldra:opacity-0 ' +
  'eldra:disabled:cursor-not-allowed';

const boxClass = computed(() => [[BOX, BOX_SIZE[props.size], boxState.value], props.classes?.box]);

/**
 * The mark (spec "Checkbox" → Behaviour & motion): "The tick scales in from 0 over `duration-fast`
 * with `ease-out`. … With reduced motion the tick simply appears." Reduced motion needs no class:
 * `tokens.css` zeroes `--eldra-duration-fast` under `prefers-reduced-motion`, which is what
 * `duration-fast` reads.
 *
 * The mark is one part with two shapes, so a disabled *checked* box keeps its tick (spec's States
 * table) while an empty one has nothing to show.
 */
const checkClass = computed(() => [
  [
    'eldra:pointer-events-none eldra:size-2.5 eldra:text-primary-contrast eldra:transition-transform eldra:duration-fast eldra:ease-out',
    isMarked.value ? 'eldra:scale-100' : 'eldra:scale-0',
  ],
  props.classes?.check,
]);

/**
 * Spec "Checkbox" → Sizes: label 0.9375rem on a 1.5rem line — the same two numbers as the
 * compact-control type, so it is the same utility rather than a second one that would drift from
 * it. (Not the mobile 1rem override: that rule is scoped to "inputs, textareas, select triggers
 * and select search fields", where it stops iOS zooming into a focused field.)
 */
const labelClass = computed(() => [
  ['eldra:text-control eldra:min-w-0', props.disabled ? 'eldra:text-muted' : 'eldra:text-text'],
  SECTION_TEXT,
  props.classes?.label,
]);

/** Spec "Checkbox" → Sizes: "Hint: 0.875rem, `muted`, on its own line", in column 2 under it. */
const hintClass = computed(() => [
  'eldra:text-body-sm eldra:text-muted eldra:col-start-2 eldra:min-w-0',
  SECTION_QUIET_TEXT,
  props.classes?.hint,
]);

/**
 * With an `error`, the row and its error message sit in one box (the `field` part), so the message
 * stays outside the `<label>` and out of the control's name. Without one, the row is the root as
 * it always was.
 */
const fieldClass = computed(() => [
  'eldra:grid eldra:w-fit eldra:max-w-full eldra:content-start eldra:gap-1',
  props.classes?.field,
]);
const Field: FunctionalComponent = (_props, { slots: own }) => {
  const row = own.default?.()[0];
  if (!hasError.value) return row;
  const attrs = { 'data-eldra-ui': '', 'data-eldra-scope': eldra.scope, 'data-part': 'field' };
  return h('div', { ...attrs, class: fieldClass.value }, [
    row,
    h(FieldError, { id: errorId.value, classes: props.classes }, () => props.error),
  ]);
};

function onChange(event: Event): void {
  const el = event.target as HTMLInputElement;
  model.value = el.checked;
  emit('change', el.checked);
  syncElement();
}
</script>

<template>
  <Field>
    <component
      :is="isNamedByField ? 'span' : 'label'"
      data-eldra-ui
      :data-eldra-scope="eldra.scope"
      data-part="root"
      :class="rootClass(isLabelled())"
    >
      <span data-part="box" :class="boxClass">
        <!-- The native control, invisible but focusable, in the tab order and over the drawn box,
           which is its appearance. -->
        <input
          ref="controlRef"
          v-bind="controlAttrs()"
          :class="CONTROL"
          type="checkbox"
          :id="controlId"
          :name="name"
          :value="value"
          :checked="model"
          :required="isRequired || undefined"
          :disabled="disabled || undefined"
          :aria-invalid="isInvalid ? 'true' : undefined"
          :aria-describedby="describedBy"
          :aria-controls="controls"
          :aria-checked="indeterminate ? 'mixed' : undefined"
          @change="onChange"
        />
        <!-- The mark. The box is 0.625rem across and the viewBox 10 units, so one unit is one pixel
           of the mark at its drawn size: `stroke-width="2"` is the spec's 2px, and the dash is the
           spec's 0.625rem wide (10 × 2 units of ink).

           The tick is **Tabler's check** (`M5 12l5 5l10 -10` over 24 units), scaled by 0.5 and
           centred: a 7.5 × 5 centreline, so 3 : 2 rather than the 2 : 1 the spec's literal
           0.3125 × 0.625rem ink box gives. Drawn at 2 : 1 it read flat — a shallow V rather than a
           tick (operator finding) — and the ratio was the reason. Ink (centreline plus a 1-unit
           round cap each side) is 9.5 × 7 units, inside the box at every edge. Decorative: the
           checked state is the input's, which assistive technology reads. -->
        <svg
          data-part="check"
          :class="checkClass"
          viewBox="0 0 10 10"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path v-if="indeterminate" data-mark="dash" d="M1 5h8" />
          <path v-else data-mark="tick" d="M1.25 5l2.5 2.5l5 -5" />
        </svg>
      </span>

      <span
        v-if="isLabelled()"
        :data-eldra-slot="eldra.slotHost('default')"
        data-part="label"
        :class="labelClass"
        ><slot /><RequiredMark v-if="requiredMark" :classes="classes" /><VisuallyHidden
          v-if="requiredMark && !isRequired"
          >{{ m.required }}</VisuallyHidden
        ></span
      >

      <span
        v-if="hasHint"
        :data-eldra-slot="eldra.slotHost('hint')"
        data-part="hint"
        :class="hintClass"
      >
        <slot name="hint">{{ hint }}</slot>
      </span>
    </component>
  </Field>
</template>
