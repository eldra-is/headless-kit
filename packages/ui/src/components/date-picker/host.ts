import type { InjectionKey, Ref } from 'vue';

/**
 * `DatePicker` hosting a `DateCalendar`: the picker's own button under the calendar closes the
 * month and year grids (as it closes the time view), so the calendar draws no button of its own and
 * says here whether a grid is open.
 */
export interface CalendarHost {
  /** Whether the host draws the button that closes a grid (only while it has a time view). */
  ownsBack: Readonly<Ref<boolean>>;
  gridOpen: Ref<boolean>;
}

export const CALENDAR_HOST: InjectionKey<CalendarHost> = Symbol('eldra-date-calendar-host');
