<script setup lang="ts">
import { computed, inject, nextTick, onMounted, provide, ref, toRaw, useAttrs, watch } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useEldraUiLocale } from '../../composables/useLocale';
import { useMessages } from '../../composables/useMessages';
import { CALENDAR_UP_PATHS, CLOCK_PATHS } from '../../icons/paths';
import { joinIds, useUiId } from '../../utils/id';
import Button from '../button/Button.vue';
import { FIELD_KEY } from '../field-wrapper/context';
import { FOCUSABLE as TAB_STOP, OVERLAY_OWNER_ATTRIBUTE } from '../../composables/useOverlay';
import { usePopover } from '../select/usePopover';
import Spinner from '../spinner/Spinner.vue';
import {
  ACTIONS,
  FIELD,
  INLINE_PANEL,
  LABEL,
  PANEL,
  RANGE_FIELDS,
  ROOT,
  STAGE_OVERLAY,
  TIME_TOGGLE,
} from './classes';
import DatePickerButton from './DatePickerButton.vue';
import DateCalendar from './DateCalendar.vue';
import DateTextField from './DateTextField.vue';
import { CALENDAR_HOST } from './host';
import { compare, fromValue, today, type CalendarDate, type TimeOfDay } from './dateMath';
import type { FieldKind } from './dateText';
import PickerIcon from './PickerIcon.vue';
import TimePanel from './TimePanel.vue';
import type {
  DatePickerInvalidReason,
  DatePickerProps,
  CalendarDateRange,
  DateRangeValue,
  DateValue,
} from './types';
import {
  isoOf,
  TIME_ONLY_DAY,
  timeText,
  useDatePickerValue,
  type PickedDate,
} from './useDatePickerValue';

/**
 * A date, a range, a date and time, or a time, typed in segments or picked from a panel. Each
 * date is a segmented `Input`; focusing it (unless `openOnFocus` is off), its calendar button or
 * `Alt+ArrowDown` opens the panel in a non-modal popup through `usePopover`, which teleports it
 * into a modal `<dialog>` the field sits in. The panel is `DateCalendar`, a button to the time view
 * when `time` is on, and Cancel and Apply wherever a pick does not finish (`showsActions`).
 * `inline` renders the panel alone.
 *
 * The whole field belongs to the popup (`data-eldra-overlay-owner`): a press in it does not close
 * the panel, and `Tab` walks the field's stops, then the panel's, then out to whatever follows the
 * picker, closing the panel. Escape belongs to `usePopover` alone, once the month, year, hour and
 * minute grids (which consume it to close themselves) are shut: it closes the panel, returns focus
 * to the field and consumes the key (so a `<dialog>` around the field stays open). While Cancel and
 * Apply show, the panel holds its picks until Apply, so every other way out (Cancel, Escape, `Tab`
 * out, a press outside) leaves the value as the panel found it. Text typed into the field is the
 * field's own edit, committed as it always is, and the panel follows it.
 */

defineOptions({ inheritAttrs: false });

const eldra = useEldraScope();

const props = withDefaults(defineProps<DatePickerProps>(), {
  modelValue: undefined,
  mode: 'single',
  time: false,
  minuteStep: 1,
  valueFormat: 'date',
  months: 1,
  inline: false,
  min: null,
  max: null,
  weekStart: 1,
  locale: undefined,
  region: undefined,
  autoApply: true,
  openOnFocus: true,
  clearable: false,
  disabled: false,
  readonly: false,
  loading: false,
  // Undefined, not false: these fall back to the field wrapper's context.
  invalid: undefined,
  required: undefined,
  id: undefined,
  name: undefined,
  describedBy: undefined,
  placement: 'bottom-start',
  teleport: true,
  size: 'md',
  messages: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  'update:modelValue': [value: DateValue | DateRangeValue | null];
  open: [];
  close: [];
  /** Focus came into the picker (its fields, buttons or panel) from outside it. */
  focus: [event: FocusEvent];
  /** Focus left the picker and its panel. */
  blur: [event: FocusEvent];
  /** Whether the typed text can be read and is in bounds, in every field: on each change and once on mount. */
  'update:valid': [valid: boolean];
}>();

const m = useMessages(() => props.messages);
const attrs = useAttrs();
const ambientLocale = useEldraUiLocale();
const locale = computed(() => props.locale ?? ambientLocale.value);
const region = computed(() => props.region ?? locale.value);
const isRange = computed(() => props.mode === 'range');
const timeOnly = computed(() => props.mode === 'time');
const withTime = computed(() => props.time && !timeOnly.value);
const kind = computed<FieldKind>(() =>
  timeOnly.value ? 'time' : withTime.value ? 'datetime' : 'date'
);
const letters = computed(() => {
  const [day = 'dd', month = 'mm', year = 'yyyy'] = m.value.datePickerDateLetters.split(/\s+/);
  const [hour = 'hh', minute = 'mm'] = m.value.datePickerTimeLetters.split(/\s+/);
  return { day, month, year, hour, minute };
});

// --- the field wrapper ---------------------------------------------------------------------------

const field = inject(FIELD_KEY, null);
const controlId = useUiId(
  'date-picker',
  () => props.id ?? (field?.value.labelsControl === true ? field.value.id : undefined)
);
const labelledBy = computed(() =>
  field?.value.labelsControl === true && field.value.labelled !== false
    ? field.value.labelId
    : undefined
);
const describedBy = computed(() => joinIds(props.describedBy, field?.value.describedBy));
const isInvalid = computed(() => props.invalid ?? field?.value.invalid ?? false);
const isRequired = computed(() => props.required ?? field?.value.required ?? false);
const panelId = computed(() => `${controlId.value}-panel`);
const hintId = computed(() => `${controlId.value}-keys`);
/** Says how to reach the panel from the keyboard, to a screen reader only. */
const hint = computed(() =>
  timeOnly.value ? m.value.datePickerTimeKeyboardHint : m.value.datePickerKeyboardHint
);
const fieldDescribedBy = computed(() =>
  joinIds(describedBy.value, showCalendarButton.value ? hintId.value : undefined)
);
const endId = computed(() => `${controlId.value}-end`);

/** A range is a group of two labelled fields; a single field takes the consumer's attributes itself. */
const ownAttrs = computed(() => {
  const { class: _class, ...rest } = attrs;
  return rest;
});
const groupAttrs = computed(() => (isRange.value || props.inline ? ownAttrs.value : {}));

// --- the value -----------------------------------------------------------------------------------

/** The value this picker last emitted, so its own write coming back is not taken for a parent's. */
const NONE = Symbol('none');
let emittedValue: unknown = NONE;
const { ends, commit } = useDatePickerValue(props, (event, value) => {
  emittedValue = value;
  emit(event, value);
});
const minDate = computed(() => fromValue(props.min));
const maxDate = computed(() => fromValue(props.max));

const later = (a: CalendarDate | null, b: CalendarDate | null) =>
  !a ? b : !b ? a : compare(a, b) >= 0 ? a : b;
const earlier = (a: CalendarDate | null, b: CalendarDate | null) =>
  !a ? b : !b ? a : compare(a, b) <= 0 ? a : b;
/** A typed end before the start, or a start after the end, is refused like a date out of bounds. */
const startMax = computed(() =>
  isRange.value ? earlier(maxDate.value, ends.value[1]?.date ?? null) : maxDate.value
);
const endMin = computed(() => later(minDate.value, ends.value[0]?.date ?? null));

const startParses = ref(false);
const unreadable = ref([false, false]);
function onUnreadable(index: number, value: boolean): void {
  unreadable.value = unreadable.value.map((was, i) => (i === index ? value : was));
}
const isValid = computed(() => !unreadable.value.some(Boolean));
watch(isValid, (value) => emit('update:valid', value));
onMounted(() => emit('update:valid', isValid.value));
const endDisabled = computed(
  () => props.disabled || (!ends.value[0] && !ends.value[1] && !startParses.value)
);

const canClear = computed(() => props.clearable && !props.disabled && !props.readonly);
const showCalendarButton = computed(() => !props.readonly);

const startField = ref<InstanceType<typeof DateTextField> | null>(null);
const endField = ref<InstanceType<typeof DateTextField> | null>(null);
const fieldOf = (index: number) => (index === 0 ? startField.value : endField.value);
const setField = (index: number) => (el: unknown) => {
  const field = el as InstanceType<typeof DateTextField> | null;
  if (index === 0) startField.value = field;
  else endField.value = field;
};

function commitEnd(index: number, value: PickedDate | null): void {
  const next = [...ends.value];
  next[index] = value;
  commit(next);
}

async function focusEnd(): Promise<void> {
  await nextTick();
  endField.value?.focus();
}

async function onStartEnter(event: KeyboardEvent): Promise<void> {
  if (!isRange.value) return;
  event.preventDefault();
  await focusEnd();
}

function onStartFilled(): void {
  if (isRange.value && !ends.value[1]) void focusEnd();
}

/** Puts every field's text back to the value's, dropping unreadable text. */
function syncFields(): void {
  startField.value?.sync();
  endField.value?.sync();
}
/** After a write the fields cannot see: the value may be unchanged, or not yet back from the parent. */
function syncAfterWrite(): void {
  void nextTick(syncFields);
}
// A write from the parent, even of the same date again (a form reset), drops unreadable text.
watch(
  () => props.modelValue,
  (value) => {
    const own = toRaw(value) === toRaw(emittedValue);
    emittedValue = NONE;
    if (own) return;
    startField.value?.syncUnreadable();
    endField.value?.syncUnreadable();
  }
);

/** The start's clear button empties the whole value; the end's, the end alone. */
function clear(index: number): void {
  commit(index === 0 ? ends.value.map(() => null) : [ends.value[0] ?? null, null]);
  syncAfterWrite();
  fieldOf(index)?.focus();
}

// --- the panel -----------------------------------------------------------------------------------

const MIDNIGHT: TimeOfDay = { hour: 0, minute: 0 };
const rootRef = ref<HTMLElement | null>(null);
const fieldRef = ref<HTMLElement | null>(null);
/** The input focus goes back to when the panel closes: the field it was opened from. */
const triggerRef = ref<HTMLElement | null>(null);
const inputOf = (index: number): HTMLElement | null =>
  fieldRef.value?.querySelectorAll<HTMLElement>('input')[index] ?? null;
/** What the panel opens under: the field it was opened from, so a range's end opens under the end. */
const anchorRef = computed<HTMLElement | null>(
  () => triggerRef.value?.closest<HTMLElement>('[data-date-field]') ?? fieldRef.value
);
onMounted(() => {
  triggerRef.value = inputOf(0);
});
const panelRef = ref<HTMLElement | null>(null);
/** Whether focus is in the panel: only then may it slide over the field to stay in view (2.4.11). */
const focusInPanel = ref(false);
const calendarRef = ref<InstanceType<typeof DateCalendar> | null>(null);

/** What the open panel shows as picked; applied at once unless `autoApply` is off. */
const draft = ref<CalendarDateRange>([null, null]);
const draftTimes = ref<[TimeOfDay, TimeOfDay]>([MIDNIGHT, MIDNIGHT]);
const draftFromValue = (): CalendarDateRange => [
  ends.value[0]?.date ?? null,
  ends.value[1]?.date ?? null,
];
const timesFromValue = (fallback = MIDNIGHT): [TimeOfDay, TimeOfDay] => [
  ends.value[0]?.time ?? fallback,
  ends.value[1]?.time ?? fallback,
];
/** The time a popup opens on with no value: now, to the minute, as the browser's clock has it. */
function now(): TimeOfDay {
  const date = new Date();
  return { hour: date.getHours(), minute: date.getMinutes() };
}
/** Whether the time view is laid over the calendar. */
const timeView = ref(false);
/** Whether the calendar's month or year grid is open: the button under it closes that too. */
const gridOpen = ref(false);
provide(CALENDAR_HOST, { gridOpen, ownsBack: withTime });
/** Whether an hour or minute grid is open over the time view, and the time views to close it in. */
const timeGridOpen = ref(false);
const timePanels: (InstanceType<typeof TimePanel> | null)[] = [];
const setTimePanel = (index: number) => (el: unknown) => {
  timePanels[index] = el as InstanceType<typeof TimePanel> | null;
};

/** The day the calendar opens on. Moved only when the start itself changes, never by an end pick. */
const focusDate = ref<CalendarDate | undefined>(ends.value[0]?.date ?? ends.value[1]?.date);
watch(
  () => isoOf(ends.value[0] ?? ends.value[1] ?? null),
  () => {
    const date = ends.value[0]?.date ?? ends.value[1]?.date;
    if (date && !timeOnly.value) focusDate.value = date;
  }
);

function focusIntoPanel(): void {
  if (timeOnly.value || timeView.value) {
    panelRef.value?.querySelector<HTMLElement>('[data-time-number="hour"]')?.focus();
    return;
  }
  calendarRef.value?.focusActive();
}

const {
  isOpen,
  panelStyle,
  teleportTo,
  teleportDisabled,
  open: openPopover,
  close: closePopover,
} = usePopover({
  trigger: triggerRef,
  content: panelRef,
  anchor: anchorRef,
  canOpen: () => !props.disabled && !props.readonly && !props.inline,
  placement: props.placement,
  teleport: props.teleport,
  // The calendar is tall: on a short screen it covers the field rather than run off the edge, but
  // only once focus has left the field for the panel, so the field in focus is never covered.
  keepInView: () => focusInPanel.value,
  tabRedirect: true,
  onOpen: () => {
    draft.value = draftFromValue();
    draftTimes.value = timesFromValue(now());
    timeView.value = false;
    timeGridOpen.value = false;
    emit('open');
  },
  onClose: () => {
    focusInPanel.value = false;
    // Focus coming back to the field as the panel closes must not open it again.
    holdFocusOpen = true;
    void nextTick(() => (holdFocusOpen = false));
    emit('close');
  },
  afterOpen: async () => {
    if (openedFromField) {
      openedFromField = false;
      return;
    }
    await nextTick();
    focusIntoPanel();
  },
});

/** Open the panel and move focus into it; already open (from the field), just move focus in. */
async function open(): Promise<void> {
  if (isOpen.value) focusIntoPanel();
  else openPopover();
  await nextTick();
  await nextTick();
}

function toggle(index: number): void {
  if (isOpen.value) {
    closePopover();
    return;
  }
  triggerRef.value = inputOf(index) ?? triggerRef.value;
  void open();
}

let openedFromField = false;
let holdFocusOpen = false;
/** Focus or a press in an input opens the panel on it, leaving focus where it is. */
function openFromField(event: Event): void {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  triggerRef.value = input;
  if (!props.openOnFocus || holdFocusOpen || isOpen.value) return;
  openedFromField = true;
  openPopover();
  if (!isOpen.value) openedFromField = false;
}

/**
 * Cancel and Apply show wherever a pick does not finish the value: with `autoApply` off, and in a
 * popup for a date and time or a time alone, where picking a day leaves the time to set. A single
 * date or a range with `autoApply` closes on the pick that completes it. Inline, nothing closes,
 * so the row shows only when `autoApply` is off.
 */
const showsActions = computed(() =>
  props.inline ? !props.autoApply : !props.autoApply || withTime.value || timeOnly.value
);
/** Whether a pick is written at once rather than held in the panel until Apply. */
const applies = computed(() => !showsActions.value);
const canPick = () => !props.disabled && !props.readonly;
const pickedAt = (date: CalendarDate, index: number): PickedDate =>
  withTime.value ? { date, time: draftTimes.value[index] } : { date };

/** A pick that is written at once closes the popup it was made in. */
const closesOnPick = computed(() => !props.inline && applies.value);

function onSelect(date: CalendarDate): void {
  if (!canPick()) return;
  draft.value = [date, null];
  if (!applies.value) return;
  commit([pickedAt(date, 0)]);
  syncAfterWrite();
  if (closesOnPick.value) closePopover();
}

function onRangeSelect([start, end]: [CalendarDate, CalendarDate | null]): void {
  if (!canPick()) return;
  draft.value = [start, end];
  if (!applies.value) return;
  commit([pickedAt(start, 0), end ? pickedAt(end, 1) : null]);
  syncAfterWrite();
  if (end && closesOnPick.value) closePopover();
}

function withinBounds(d: CalendarDate): CalendarDate {
  if (minDate.value && compare(d, minDate.value) < 0) return minDate.value;
  if (maxDate.value && compare(d, maxDate.value) > 0) return maxDate.value;
  return d;
}

function onTime(index: number, time: TimeOfDay): void {
  if (!canPick()) return;
  const times: [TimeOfDay, TimeOfDay] = [...draftTimes.value];
  times[index] = time;
  draftTimes.value = times;
  if (!applies.value) return;
  if (timeOnly.value) {
    commit([{ date: TIME_ONLY_DAY, time }]);
  } else {
    const dates = [...draftFromValue()];
    // A time set before any date is on today's, as a typed time with no date would be.
    if (!isRange.value && !dates[0]) dates[0] = withinBounds(today());
    if (!dates[index]) return;
    commit(
      isRange.value
        ? dates.map((date, i) => (date ? { date, time: times[i] } : null))
        : [{ date: dates[0]!, time: times[0] }]
    );
  }
  syncAfterWrite();
}

function apply(): void {
  const [start, end] = draft.value;
  if (timeOnly.value) commit([{ date: TIME_ONLY_DAY, time: draftTimes.value[0] }]);
  else if (isRange.value)
    commit([start ? pickedAt(start, 0) : null, end ? pickedAt(end, 1) : null]);
  else if (start) commit([pickedAt(start, 0)]);
  syncAfterWrite();
  if (!props.inline) closePopover();
}

function cancel(): void {
  if (!props.inline) {
    closePopover();
    return;
  }
  draft.value = draftFromValue();
  draftTimes.value = timesFromValue(draftTimes.value[0]);
}

// A date typed into the field while the panel holds a pick: the panel follows the field.
watch(
  () => `${isoOf(ends.value[0] ?? null)}|${isoOf(ends.value[1] ?? null)}`,
  () => {
    if (!isOpen.value || applies.value) return;
    draft.value = draftFromValue();
    draftTimes.value = timesFromValue(draftTimes.value[0]);
  }
);

/** The tab stops in `root`, in document order. */
function tabStops(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TAB_STOP)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.hasAttribute('disabled') &&
      el.closest('[inert], [hidden], [aria-hidden="true"]') === null &&
      el.getClientRects().length > 0
  );
}

/**
 * Where `Tab` goes from the panel's last stop: the first stop after the picker in the page (or in
 * the modal `<dialog>` it sits in), wrapping to the first there is, never `<body>`.
 */
function stopAfterPicker(): HTMLElement | null {
  const root = rootRef.value;
  if (!root) return null;
  let scope: ParentNode = document.body;
  try {
    scope = root.closest<HTMLElement>(':modal') ?? document.body;
  } catch {
    // No `:modal` support: no top layer to stay in.
  }
  const outside = tabStops(scope).filter(
    (el) => !root.contains(el) && panelRef.value?.contains(el) !== true
  );
  const after = outside.find(
    (el) => (root.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  );
  return after ?? outside[0] ?? null;
}

function onPanelKeydown(event: KeyboardEvent): void {
  // Alt+Arrow Up, as Escape: back to the field, the panel closed and any held pick dropped.
  if (event.key === 'ArrowUp' && event.altKey && !props.inline) {
    event.preventDefault();
    event.stopPropagation();
    closePopover();
    return;
  }
  if (event.key !== 'Tab' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)
    return;
  if (props.inline || !panelRef.value) return;
  if (document.activeElement !== tabStops(panelRef.value).at(-1)) return;
  event.preventDefault();
  const next = stopAfterPicker();
  closePopover(false);
  (next ?? triggerRef.value)?.focus();
}

const calendarValue = computed(() => (applies.value ? draftFromValue() : draft.value));
watch(
  () => (applies.value ? `${isoOf(ends.value[0] ?? null)}|${isoOf(ends.value[1] ?? null)}` : ''),
  () => {
    if (applies.value) draftTimes.value = timesFromValue();
  },
  { immediate: true }
);
const gridStep = computed(() => (props.minuteStep > 1 ? props.minuteStep : 5));
const timeLabels = computed(() =>
  isRange.value ? [m.value.datePickerStart, m.value.datePickerEnd] : [m.value.datePickerTime]
);

async function toggleTimeView(): Promise<void> {
  if (timeGridOpen.value) {
    timePanels.forEach((panel) => panel?.closeGrid());
    return;
  }
  if (gridOpen.value) {
    calendarRef.value?.closeGrid();
    return;
  }
  timeView.value = !timeView.value;
  await nextTick();
  if (timeView.value) focusIntoPanel();
  else calendarRef.value?.focusActive();
}

// --- focus in and out ----------------------------------------------------------------------------

let focused = false;
const inside = (node: Node | null): boolean =>
  !!node && (rootRef.value?.contains(node) === true || panelRef.value?.contains(node) === true);

function onFocusIn(event: FocusEvent): void {
  if (focused) return;
  focused = true;
  emit('focus', event);
}

function onFocusOut(event: FocusEvent): void {
  // Checked once the event is over: closing the panel moves focus back to the button in the same
  // dispatch, and that is not focus leaving.
  queueMicrotask(() => {
    if (!focused || inside(document.activeElement)) return;
    focused = false;
    emit('blur', event);
  });
}

function onPanelFocusIn(event: FocusEvent): void {
  focusInPanel.value = true;
  onFocusIn(event);
}

function onPanelFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (!(next instanceof Node) || panelRef.value?.contains(next) !== true)
    focusInPanel.value = false;
  onFocusOut(event);
}

// --- classes -------------------------------------------------------------------------------------

const fieldClass = computed(() => [isRange.value ? RANGE_FIELDS : FIELD, props.classes?.field]);
const labelClass = computed(() => [LABEL, props.classes?.label]);
const panelClass = computed(() => [...(props.inline ? INLINE_PANEL : PANEL), props.classes?.panel]);
const actionsClass = computed(() => [ACTIONS, props.classes?.actions]);
const ends2 = computed(() => (isRange.value ? [0, 1] : [0]));
const panelLabel = computed(() =>
  timeOnly.value ? m.value.datePickerTime : m.value.datePickerDialog
);

defineExpose({
  /** Open the panel; resolves once focus is in it. */
  open,
  /** Close the panel, returning focus to the field. While Cancel and Apply show, it cancels. */
  close: () => closePopover(),
  isOpen,
  /** Put every field's text back to the value's, dropping unreadable text (a form reset). */
  reset: syncFields,
  /** Whether the typed text can be read and is in bounds, in every field. */
  isValid,
  /** Why typed text is refused: `'notADate'` or `'outOfRange'` (outside `min`/`max`), else `null`. */
  invalidReason: computed<DatePickerInvalidReason | null>(
    () => startField.value?.reason ?? endField.value?.reason ?? null
  ),
});
</script>

<template>
  <div
    ref="rootRef"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="[ROOT, $attrs.class]"
    v-bind="groupAttrs"
    :role="isRange && !inline ? 'group' : undefined"
    :aria-labelledby="
      isRange && !inline
        ? (labelledBy ?? (ownAttrs['aria-labelledby'] as string | undefined))
        : undefined
    "
    :aria-busy="loading ? 'true' : undefined"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <span
      v-if="!inline && showCalendarButton"
      :id="hintId"
      data-part="keyboardHint"
      class="eldra:sr-only"
      >{{ hint }}</span
    >
    <div
      v-if="!inline"
      ref="fieldRef"
      data-part="field"
      :class="fieldClass"
      v-bind="{ [OVERLAY_OWNER_ATTRIBUTE]: panelId }"
      @focusin="openFromField"
      @click="openFromField"
    >
      <div
        v-for="index in ends2"
        :key="index"
        data-date-field
        class="eldra:flex eldra:min-w-0 eldra:flex-1 eldra:flex-col eldra:gap-1.5"
      >
        <label v-if="isRange" :for="index === 0 ? controlId : endId" :class="labelClass">
          {{ index === 0 ? m.datePickerStart : m.datePickerEnd }}
        </label>
        <DateTextField
          :ref="setField(index)"
          v-bind="isRange ? {} : ownAttrs"
          class="eldra:w-full"
          :value="ends[index] ?? null"
          :locale="region"
          :kind="kind"
          :letters="letters"
          :min="index === 0 ? minDate : endMin"
          :max="index === 0 ? startMax : maxDate"
          :id="index === 0 ? controlId : endId"
          :size="size"
          :invalid="isInvalid"
          :required="isRequired"
          :disabled="index === 0 ? disabled : endDisabled"
          :readonly="readonly"
          :described-by="fieldDescribedBy"
          :control-class="classes?.control"
          @commit="commitEnd(index, $event)"
          @draft="index === 0 && (startParses = $event)"
          @unreadable="onUnreadable(index, $event)"
          @enter="index === 0 && onStartEnter($event)"
          @filled="index === 0 && onStartFilled()"
          @open-calendar="open"
        >
          <template v-if="showCalendarButton" #prefix>
            <DatePickerButton
              :id="index === 0 ? `${controlId}-calendar` : `${controlId}-end-calendar`"
              :icon="timeOnly ? 'clock' : 'calendar'"
              :label="timeOnly ? m.datePickerOpenTime : m.datePickerOpenCalendar"
              data-part="calendarButton"
              :size="size"
              :class="classes?.calendarButton"
              aria-haspopup="dialog"
              :aria-expanded="isOpen ? 'true' : 'false'"
              :aria-controls="panelId"
              :disabled="index === 0 ? disabled : endDisabled"
              @click="toggle(index)"
            />
          </template>
          <template v-if="(canClear && ends[index]) || loading" #suffix>
            <Spinner v-if="loading" class="eldra:me-2 eldra:text-muted" />
            <DatePickerButton
              v-else
              icon="clear"
              :label="m.clear"
              data-part="clearButton"
              :size="size"
              :class="classes?.clearButton"
              @click="clear(index)"
            />
          </template>
        </DateTextField>
      </div>
    </div>

    <template v-if="name">
      <input
        v-for="(end, index) in ends"
        :key="index"
        type="hidden"
        :name="name"
        :value="timeOnly ? (end ? timeText(end.time ?? MIDNIGHT) : '') : isoOf(end)"
        :disabled="disabled || undefined"
      />
    </template>

    <Teleport v-if="inline || isOpen" :to="teleportTo" :disabled="inline || teleportDisabled">
      <div
        :id="panelId"
        ref="panelRef"
        data-eldra-ui
        :data-eldra-scope="eldra.scope"
        data-part="panel"
        :role="inline ? 'group' : 'dialog'"
        :aria-label="inline && labelledBy ? undefined : panelLabel"
        :aria-labelledby="inline ? labelledBy : undefined"
        :aria-busy="inline && loading ? 'true' : undefined"
        :inert="(inline && disabled) || undefined"
        :class="panelClass"
        :style="inline ? undefined : panelStyle"
        @focusin="onPanelFocusIn"
        @focusout="onPanelFocusOut"
        @keydown.capture="onPanelKeydown"
      >
        <div class="eldra:relative">
          <DateCalendar
            v-if="!timeOnly"
            ref="calendarRef"
            class="eldra:w-full"
            :inert="timeView || undefined"
            :mode="isRange ? 'range' : 'single'"
            :model-value="calendarValue[0]"
            :range="calendarValue"
            :months="months"
            :min="minDate"
            :max="maxDate"
            :week-start="weekStart"
            :locale="locale"
            :focus-date="focusDate"
            :messages="messages"
            @select="onSelect"
            @range-select="onRangeSelect"
          />
          <div v-if="timeOnly || timeView" :class="timeOnly ? 'eldra:relative' : STAGE_OVERLAY">
            <div
              class="eldra:flex eldra:h-full eldra:items-center eldra:justify-center eldra:gap-6"
            >
              <div
                v-for="(label, index) in timeLabels"
                :key="index"
                class="eldra:flex eldra:flex-col eldra:items-center"
              >
                <span v-if="isRange" class="eldra:pt-4 eldra:text-label eldra:text-muted">{{
                  label
                }}</span>
                <TimePanel
                  :ref="setTimePanel(index)"
                  :value="draftTimes[index]!"
                  :host-back="withTime"
                  @grid="timeGridOpen = $event"
                  :minute-step="minuteStep"
                  :grid-step="gridStep"
                  :messages="m"
                  @change="onTime(index, $event)"
                />
              </div>
            </div>
          </div>
        </div>
        <div v-if="withTime" class="eldra:flex eldra:justify-center eldra:pt-1.5">
          <button
            type="button"
            data-part="timeToggle"
            :class="TIME_TOGGLE"
            :aria-label="
              timeGridOpen
                ? m.datePickerBackToTime
                : timeView || gridOpen
                  ? m.datePickerBackToCalendar
                  : m.datePickerOpenTime
            "
            :data-active="timeView && !timeGridOpen ? '' : undefined"
            @click="toggleTimeView"
          >
            <PickerIcon
              :paths="timeGridOpen || !(timeView || gridOpen) ? CLOCK_PATHS : CALENDAR_UP_PATHS"
            />
          </button>
        </div>
        <div v-if="showsActions" data-part="actions" :class="actionsClass">
          <Button variant="outline" type="button" class="eldra:flex-1" @click="cancel">
            {{ m.datePickerCancel }}
          </Button>
          <Button variant="primary" type="button" class="eldra:flex-1" @click="apply">
            {{ m.datePickerApply }}
          </Button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
