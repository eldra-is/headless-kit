<script setup lang="ts">
import { computed, inject, nextTick, onMounted, ref, toRaw, useAttrs, watch } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useEldraUiLocale } from '../../composables/useLocale';
import { useMessages } from '../../composables/useMessages';
import { joinIds, useUiId } from '../../utils/id';
import Button from '../button/Button.vue';
import { FIELD_KEY } from '../field-wrapper/context';
import { usePopover } from '../select/usePopover';
import Spinner from '../spinner/Spinner.vue';
import { ACTIONS, FIELD, INLINE_PANEL, PANEL, ROOT, SEPARATOR } from './classes';
import DatePickerButton from './DatePickerButton.vue';
import DateCalendar from './DateCalendar.vue';
import DateTextField from './DateTextField.vue';
import { compare, fromValue, type CalendarDate } from './dateMath';
import type {
  DatePickerInvalidReason,
  DatePickerProps,
  CalendarDateRange,
  DateRangeValue,
  DateValue,
} from './types';
import { isoOf, useDatePickerValue, type PickedDate } from './useDatePickerValue';

/**
 * A date (or a range, or a date and time) typed in the locale's order or picked from a calendar.
 * Each date is a typed `Input`; the calendar button opens `DateCalendar` in a non-modal popup
 * through `usePopover`, which teleports it into a modal `<dialog>` the field sits in.
 *
 * Escape belongs to `usePopover` alone: its document listener closes the panel, returns focus to
 * the calendar button and consumes the key (so a `<dialog>` around the field stays open).
 * `DateCalendar`'s own `escape` event is for a host with no popup and is not listened to here.
 */

defineOptions({ inheritAttrs: false });

const eldra = useEldraScope();

const props = withDefaults(defineProps<DatePickerProps>(), {
  modelValue: undefined,
  mode: 'single',
  time: false,
  valueFormat: 'date',
  months: 1,
  inline: false,
  min: null,
  max: null,
  weekStart: 1,
  locale: undefined,
  autoApply: true,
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
  /** Focus came into the picker (its fields, buttons or calendar) from outside it. */
  focus: [event: FocusEvent];
  /** Focus left the picker and its calendar. */
  blur: [event: FocusEvent];
  /** Whether the typed text can be read and is in bounds, in every field: on each change and once on mount. */
  'update:valid': [valid: boolean];
}>();

const m = useMessages(() => props.messages);
const attrs = useAttrs();
const ambientLocale = useEldraUiLocale();
const locale = computed(() => props.locale ?? ambientLocale.value);
const isRange = computed(() => props.mode === 'range');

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

/** A range is a group of two named fields; a single date takes the consumer's attributes itself. */
const ownAttrs = computed(() => {
  const { class: _class, ...rest } = attrs;
  return rest;
});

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

const hasValue = computed(() => ends.value.some((end) => end !== null));
const showClear = computed(
  () => props.clearable && !props.disabled && !props.readonly && hasValue.value
);
const showCalendarButton = computed(() => !props.inline && !props.readonly);

const startField = ref<InstanceType<typeof DateTextField> | null>(null);
const endField = ref<InstanceType<typeof DateTextField> | null>(null);

function commitEnd(index: number, value: PickedDate | null): void {
  const next = [...ends.value];
  next[index] = value;
  commit(next);
}

async function onStartEnter(event: KeyboardEvent): Promise<void> {
  if (!isRange.value) return;
  event.preventDefault();
  await nextTick();
  endField.value?.focus();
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

function clear(): void {
  commit(ends.value.map(() => null));
  syncAfterWrite();
  startField.value?.focus();
}

// --- the calendar --------------------------------------------------------------------------------

const rootRef = ref<HTMLElement | null>(null);
const fieldRef = ref<HTMLElement | null>(null);
const buttonRef = ref<HTMLElement | null>(null);
const setButton = (button: unknown) => {
  buttonRef.value = (button as { $el?: HTMLElement } | null)?.$el ?? null;
};
const panelRef = ref<HTMLElement | null>(null);
const calendarRef = ref<InstanceType<typeof DateCalendar> | null>(null);

/** What the open calendar shows as picked; applied at once unless `autoApply` is off. */
const draft = ref<CalendarDateRange>([null, null]);
const draftFromValue = (): CalendarDateRange => [
  ends.value[0]?.date ?? null,
  ends.value[1]?.date ?? null,
];

/** The day the calendar opens on. Moved only when the start itself changes, never by an end pick. */
const focusDate = ref<CalendarDate | undefined>(ends.value[0]?.date ?? ends.value[1]?.date);
watch(
  () => isoOf(ends.value[0] ?? ends.value[1] ?? null),
  () => {
    const date = ends.value[0]?.date ?? ends.value[1]?.date;
    if (date) focusDate.value = date;
  }
);

const {
  isOpen,
  panelStyle,
  teleportTo,
  teleportDisabled,
  open: openPopover,
  close: closePopover,
} = usePopover({
  trigger: buttonRef,
  content: panelRef,
  anchor: fieldRef,
  canOpen: () => !props.disabled && !props.readonly && !props.inline,
  placement: props.placement,
  teleport: props.teleport,
  // The calendar is tall: on a short screen it covers the field rather than run off the edge.
  keepInView: true,
  tabRedirect: true,
  onOpen: () => {
    draft.value = draftFromValue();
    emit('open');
  },
  onClose: () => emit('close'),
  afterOpen: async () => {
    await nextTick();
    calendarRef.value?.focusActive();
  },
});

async function open(): Promise<void> {
  openPopover();
  await nextTick();
  await nextTick();
}

function toggle(): void {
  if (isOpen.value) closePopover();
  else void open();
}

const applies = computed(() => props.inline || props.autoApply);
const canPick = () => !props.disabled && !props.readonly;
const withTime = (date: CalendarDate, index: number): PickedDate => ({
  date,
  time: ends.value[index]?.time,
});

function onSelect(date: CalendarDate): void {
  if (!canPick()) return;
  if (!applies.value) {
    draft.value = [date, null];
    return;
  }
  commit([withTime(date, 0)]);
  syncAfterWrite();
  if (!props.inline) closePopover();
}

function onRangeSelect([start, end]: [CalendarDate, CalendarDate | null]): void {
  if (!canPick()) return;
  if (!applies.value) {
    draft.value = [start, end];
    return;
  }
  commit([withTime(start, 0), end ? withTime(end, 1) : null]);
  syncAfterWrite();
  if (end && !props.inline) closePopover();
}

function apply(): void {
  const [start, end] = draft.value;
  if (isRange.value) commit([start ? withTime(start, 0) : null, end ? withTime(end, 1) : null]);
  else if (start) commit([withTime(start, 0)]);
  syncAfterWrite();
  closePopover();
}

const calendarValue = computed(() => (applies.value ? draftFromValue() : draft.value));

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

// --- classes -------------------------------------------------------------------------------------

const fieldClass = computed(() => [FIELD, props.classes?.field]);
const panelClass = computed(() => [...PANEL, props.classes?.panel]);
const inlinePanelClass = computed(() => [INLINE_PANEL, props.classes?.panel]);
const actionsClass = computed(() => [ACTIONS, props.classes?.actions]);

defineExpose({
  /** Open the calendar; resolves once focus is on its active day. */
  open,
  /** Close the calendar, returning focus to its button. */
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
    v-bind="isRange ? ownAttrs : {}"
    :role="isRange ? 'group' : undefined"
    :aria-labelledby="
      isRange ? (labelledBy ?? (ownAttrs['aria-labelledby'] as string | undefined)) : undefined
    "
    :aria-busy="loading ? 'true' : undefined"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <div ref="fieldRef" data-part="field" :class="fieldClass">
      <DateTextField
        ref="startField"
        v-bind="isRange ? { 'aria-label': m.datePickerStart } : ownAttrs"
        class="eldra:min-w-0 eldra:flex-1"
        :value="ends[0] ?? null"
        :locale="locale"
        :time="time"
        :min="minDate"
        :max="startMax"
        :id="controlId"
        :size="size"
        :invalid="isInvalid"
        :required="isRequired"
        :disabled="disabled"
        :readonly="readonly"
        :described-by="describedBy"
        :control-class="classes?.control"
        @commit="commitEnd(0, $event)"
        @draft="startParses = $event"
        @unreadable="onUnreadable(0, $event)"
        @enter="onStartEnter"
        @open-calendar="open"
      >
        <template v-if="!isRange && (showClear || showCalendarButton || loading)" #suffix>
          <DatePickerButton
            v-if="showClear"
            icon="clear"
            :label="m.clear"
            data-part="clearButton"
            :size="size"
            :class="classes?.clearButton"
            @click="clear"
          />
          <DatePickerButton
            v-if="showCalendarButton"
            :ref="setButton"
            :id="`${controlId}-calendar`"
            icon="calendar"
            :label="m.datePickerOpenCalendar"
            :loading="loading"
            data-part="calendarButton"
            :size="size"
            :standalone="isRange"
            :class="classes?.calendarButton"
            aria-haspopup="dialog"
            :aria-expanded="isOpen ? 'true' : 'false'"
            :aria-controls="panelId"
            :disabled="disabled"
            @click="toggle"
          />
          <Spinner v-else-if="loading" class="eldra:me-2 eldra:text-muted" />
        </template>
      </DateTextField>

      <template v-if="isRange">
        <!-- Tabler's `minus`, between the two ends. -->
        <svg
          :class="SEPARATOR"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M5 12l14 0" />
        </svg>
        <DateTextField
          ref="endField"
          :aria-label="m.datePickerEnd"
          class="eldra:min-w-0 eldra:flex-1"
          :value="ends[1] ?? null"
          :locale="locale"
          :time="time"
          :min="endMin"
          :max="maxDate"
          :id="`${controlId}-end`"
          :size="size"
          :invalid="isInvalid"
          :required="isRequired"
          :disabled="endDisabled"
          :readonly="readonly"
          :described-by="describedBy"
          :control-class="classes?.control"
          @commit="commitEnd(1, $event)"
          @unreadable="onUnreadable(1, $event)"
          @open-calendar="open"
        >
          <template v-if="showClear" #suffix>
            <DatePickerButton
              icon="clear"
              :label="m.clear"
              data-part="clearButton"
              :size="size"
              :class="classes?.clearButton"
              @click="clear"
            />
          </template>
        </DateTextField>
        <DatePickerButton
          v-if="showCalendarButton"
          :ref="setButton"
          :id="`${controlId}-calendar`"
          icon="calendar"
          :label="m.datePickerOpenCalendar"
          :loading="loading"
          data-part="calendarButton"
          :size="size"
          :standalone="isRange"
          :class="classes?.calendarButton"
          aria-haspopup="dialog"
          :aria-expanded="isOpen ? 'true' : 'false'"
          :aria-controls="panelId"
          :disabled="disabled"
          @click="toggle"
        />
      </template>
    </div>

    <template v-if="name">
      <input
        v-for="(end, index) in ends"
        :key="index"
        type="hidden"
        :name="name"
        :value="isoOf(end)"
        :disabled="disabled || undefined"
      />
    </template>

    <div v-if="inline" data-part="panel" :class="inlinePanelClass" :inert="disabled || undefined">
      <DateCalendar
        :mode="mode"
        :model-value="ends[0]?.date ?? null"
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
    </div>

    <Teleport v-if="isOpen" :to="teleportTo" :disabled="teleportDisabled">
      <div
        :id="panelId"
        ref="panelRef"
        data-eldra-ui
        :data-eldra-scope="eldra.scope"
        data-part="panel"
        role="dialog"
        :aria-label="m.datePickerDialog"
        :class="panelClass"
        :style="panelStyle"
        @focusin="onFocusIn"
        @focusout="onFocusOut"
      >
        <DateCalendar
          ref="calendarRef"
          :mode="mode"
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
        <div v-if="!autoApply" data-part="actions" :class="actionsClass">
          <Button variant="ghost" size="sm" type="button" @click="closePopover()">
            {{ m.datePickerCancel }}
          </Button>
          <Button variant="primary" size="sm" type="button" @click="apply">{{
            m.datePickerApply
          }}</Button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
