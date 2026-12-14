import type { FloatingPlacement } from '../../composables/useFloating';
import type { UiMessages } from '../../messages/en-US';
import type { CalendarDate, TimeOfDay } from './dateMath';

export type { CalendarDate, TimeOfDay };

/** Why `DatePicker` refuses its typed text: not a date, or outside `min`/`max` (or the other end). */
export type DatePickerInvalidReason = 'notADate' | 'outOfRange';

/** The parts a consumer can restyle through `DateCalendar`'s `classes`. */
export type DateCalendarPart = 'root' | 'header' | 'title' | 'nav' | 'grid' | 'weekday' | 'day';

/** A range's two ends. An end is `null` while the range is being picked. */
export type CalendarDateRange = [CalendarDate | null, CalendarDate | null];

/**
 * `DateCalendar` takes and gives `CalendarDate`s, never a `Date` or an ISO string: a plain
 * `{ year, month, day }` with `month` 1 to 12, so a day never moves with the time zone. Build one
 * by hand, from a `Date`'s `getFullYear()`, `getMonth() + 1` and `getDate()`, or read one from text
 * with `parseDateText(text, locale)?.date`.
 */
export interface DateCalendarProps {
  /** The chosen date, in `single` mode (`v-model`). */
  modelValue?: CalendarDate | null;
  /** The chosen range, in `range` mode (`v-model:range`). */
  range?: CalendarDateRange | null;
  /** `single` (the default) picks one date; `range` picks a start and then an end. */
  mode?: 'single' | 'range';
  /** How many months show side by side. Defaults to `1`. */
  months?: 1 | 2;
  /** The earliest date that can be picked. */
  min?: CalendarDate | null;
  /** The latest date that can be picked. */
  max?: CalendarDate | null;
  /** The first day of the week: `0` Sunday to `6` Saturday. Defaults to `1`, Monday. */
  weekStart?: number;
  /** The locale month and weekday names are written in. Defaults to `useEldraUiLocale()`. */
  locale?: string;
  /**
   * The day that holds the roving tab stop when the calendar opens, and whose month shows.
   * Defaults to the chosen date, else the range's start, else today; always kept within
   * `min`/`max`.
   */
  focusDate?: CalendarDate;
  /** Overrides for the component's own text: the navigation buttons, the month and year grids. */
  messages?: Partial<UiMessages>;
  /** Per-part classes, appended to the part's own. Style the root with `class` or `classes.root`. */
  classes?: Partial<Record<DateCalendarPart, string>>;
}

/**
 * A date as `DatePicker` takes and gives it: a `Date`, or an ISO string (`YYYY-MM-DD`,
 * `YYYY-MM-DDTHH:mm`); in `time` mode an `HH:mm` string.
 */
export type DateValue = Date | string;

/**
 * A range's two ends, as `DatePicker` takes and gives it. A partial range is `[start, null]`;
 * emptying the start of a full range gives `[null, end]`, so a consumer must handle a null start.
 */
export type DateRangeValue = [DateValue | null, DateValue | null];

/** The parts a consumer can restyle through `DatePicker`'s `classes`. */
export type DatePickerPart =
  | 'field'
  | 'label'
  | 'control'
  | 'calendarButton'
  | 'clearButton'
  | 'panel'
  | 'actions';

export interface DatePickerProps {
  /**
   * The value (two-way): a date, or in `range` mode `[start, end]`. The value given keeps its type
   * (a `Date` in, a `Date` out; a string in, a string out); with no value yet, `valueFormat` decides.
   */
  modelValue?: DateValue | DateRangeValue | null;
  /**
   * `single` (the default) is one date; `range` is a start and an end; `time` is a time of day
   * alone, an `HH:mm` string.
   */
  mode?: 'single' | 'range' | 'time';
  /** Adds a time of day (`HH:mm`), typed after the date and set in the calendar's time view. */
  time?: boolean;
  /**
   * Minutes the time view's steps add or take off. Defaults to `1`. The minute grid offers every
   * `minuteStep` minutes when that is more than one, else every five.
   */
  minuteStep?: number;
  /** What a new value is when none was given: `'date'` (the default) a `Date`, `'iso'` a string. */
  valueFormat?: 'date' | 'iso';
  /** How many months the calendar shows side by side. Defaults to `1`. */
  months?: 1 | 2;
  /** Shows the calendar (or the time view) on its own, with no field and no popup. */
  inline?: boolean;
  /** The earliest date that can be typed or picked. */
  min?: DateValue | null;
  /** The latest date that can be typed or picked. */
  max?: DateValue | null;
  /** The first day of the week: `0` Sunday to `6` Saturday. Defaults to `1`, Monday. */
  weekStart?: number;
  /**
   * The language the calendar's month and weekday names are written in, and the format dates are
   * written and read in unless `region` says otherwise. Defaults to `useEldraUiLocale()`.
   */
  locale?: string;
  /**
   * The regional format dates are written and read in: the order of day, month and year and what
   * separates them (`is-IS` 14.12.2026, `en-US` 12/14/2026). Defaults to `locale`. Set both to show
   * one language's names with another region's dates.
   */
  region?: string;
  /**
   * A pick that completes the value applies it and closes the popup (the default). `false` adds
   * Cancel and Apply. Date and time, and a time alone, show Cancel and Apply in a popup whatever this
   * says, because picking a day leaves the time to set; inline, they show only when this is `false`.
   */
  autoApply?: boolean;
  /**
   * Focusing a field (a click or `Tab`) opens the popup, with focus left in the field; `Tab` then
   * walks into the panel. Default `true`. `false` leaves opening to the calendar button and
   * `Alt+ArrowDown`.
   */
  openOnFocus?: boolean;
  /** Shows a clear button while there is a value. */
  clearable?: boolean;
  /** Native `disabled` on every part. */
  disabled?: boolean;
  /** The value shows and can be selected but not changed; the calendar does not open. */
  readonly?: boolean;
  /** The value is loading: `aria-busy` on the field and a spinner at its end. */
  loading?: boolean;
  /** Marks the field in error. Comes from the `FieldWrapper` otherwise. */
  invalid?: boolean;
  /** Native `required`. Comes from the `FieldWrapper` otherwise. */
  required?: boolean;
  /** The (start) input's id. Comes from the `FieldWrapper` otherwise. */
  id?: string;
  /** A form field name: a hidden input posts the ISO value (two, both with this name, for a range). */
  name?: string;
  /** `aria-describedby` ids, added to the `FieldWrapper`'s. */
  describedBy?: string;
  /**
   * Where the calendar opens. Defaults to `'bottom-start'`: under the field it was opened from, from
   * its start. Read once.
   */
  placement?: FloatingPlacement;
  /** Where the calendar panel is rendered (`usePopover`'s `teleport`). Defaults to `true`. Read once. */
  teleport?: boolean | string;
  /** `Input`'s heights. Defaults to `'md'`. */
  size?: 'sm' | 'md' | 'lg';
  /** Overrides for the component's own text. */
  messages?: Partial<UiMessages>;
  /** Per-part classes, appended to the part's own. Style the root with `class`. */
  classes?: Partial<Record<DatePickerPart, string>>;
}
