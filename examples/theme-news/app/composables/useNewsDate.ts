import { dateTimeFormat } from '@eldrajs/sdk/format/date';
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CLOCK_KEY, type NewsClock } from '../news/keys';
import { useRegion } from './useRegionalFormat';

/**
 * The moment as the clocks of the newsroom show it, in the fields of a UTC date: the formatter writes
 * Icelandic in UTC only, and the visitor's own time zone must not move a story to another day.
 */
function wallClock(iso: string, timeZone: string): Date | null {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value);
  return new Date(
    Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'))
  );
}

/**
 * How dates and times are written, in the language of the page: "14. janúar", and "14 January". The
 * month is a word in a text here, so it does not follow the regional format as an amount does.
 */
export function useNewsDate() {
  const { locale, t } = useI18n();
  const timeZone = useRegion()?.timeZone ?? 'UTC';
  const clock: NewsClock = inject(CLOCK_KEY, {
    now: ref(new Date().toISOString()),
    today: ref(null),
  });

  // "14 January", not "January 14".
  const written = computed(() => (locale.value.startsWith('en') ? 'en-GB' : locale.value));
  const dayKey = (date: Date | null) => date?.toISOString().slice(0, 10) ?? '';
  const today = computed(() =>
    clock.today.value === null ? null : dayKey(wallClock(clock.today.value, timeZone))
  );
  const thisYear = computed(() => wallClock(clock.now.value, timeZone)?.getUTCFullYear());

  function dayOf(date: Date | null): string {
    if (date === null) return '';
    return dateTimeFormat(written.value, {
      day: 'numeric',
      month: 'long',
      ...(date.getUTCFullYear() === thisYear.value ? {} : { year: 'numeric' }),
    }).format(date);
  }
  const timeOf = (date: Date | null): string =>
    date === null ? '' : `${date.getUTCHours()}:${String(date.getUTCMinutes()).padStart(2, '0')}`;

  return {
    day: (iso: string) => dayOf(wallClock(iso, timeZone)),
    time: (iso: string) => timeOf(wallClock(iso, timeZone)),
    /** The time of a story from today, once the page runs in a browser; the day of any other. */
    recent(iso: string) {
      const date = wallClock(iso, timeZone);
      return dayKey(date) === today.value ? timeOf(date) : dayOf(date);
    },
    dayAndTime(iso: string) {
      const date = wallClock(iso, timeZone);
      return date === null ? '' : t('article.at', { date: dayOf(date), time: timeOf(date) });
    },
    /** "Fimmtudagur 14. janúar", and what tells one day from another. */
    weekday(iso: string) {
      const date = wallClock(iso, timeZone);
      if (date === null) return { key: '', label: '' };
      const name = dateTimeFormat(written.value, { weekday: 'long' }).format(date);
      return {
        key: dayKey(date),
        label: `${name.charAt(0).toUpperCase()}${name.slice(1)} ${dayOf(date)}`,
      };
    },
  };
}
