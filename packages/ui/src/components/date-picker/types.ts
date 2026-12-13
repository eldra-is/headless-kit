import type { UiMessages } from '../../messages/en-US';
import type { CalendarDate } from './dateMath';

export type { CalendarDate };

/** The parts a consumer can restyle through `DateCalendar`'s `classes`. */
export type DateCalendarPart =
  | 'root'
  | 'header'
  | 'title'
  | 'nav'
  | 'grid'
  | 'weekday'
  | 'day'
  | 'footer';

/** A range's two ends. An end is `null` while the range is being picked. */
export type DateRange = [CalendarDate | null, CalendarDate | null];

export interface DateCalendarProps {
  /** The chosen date, in `single` mode. */
  modelValue?: CalendarDate | null;
  /** The chosen range, in `range` mode. */
  range?: DateRange | null;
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
  /** Overrides for the component's own text: the navigation buttons, the selects, Today. */
  messages?: Partial<UiMessages>;
  /** Per-part classes, appended to the part's own. Style the root with `class` or `classes.root`. */
  classes?: Partial<Record<DateCalendarPart, string>>;
}
