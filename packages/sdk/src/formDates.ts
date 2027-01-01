import type { EldraFormField } from './types';

/** A day of the calendar written `YYYY-MM-DD`, as a form's date field takes it. */
export function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const at = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(text);
}

/** The earliest day a `date` field takes on its own, `YYYY-MM-DD`; `today` is the visitor's own day. */
export function formEarliestDate(
  validation: EldraFormField['validation'],
  now: Date = new Date()
): string | undefined {
  const earliest = validation?.earliest;
  if (earliest !== 'today')
    return earliest !== undefined && isIsoDate(earliest) ? earliest : undefined;
  const two = (part: number): string => String(part).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** The earliest day a `date` field takes beside the form's other answers: its own, or the day in the
 *  field it may not be before, whichever is later. For a date picker's `min`. */
export function formDateMin(
  validation: EldraFormField['validation'],
  values: Readonly<Record<string, unknown>>,
  now?: Date
): string | undefined {
  const other = validation?.onOrAfter === undefined ? undefined : values[validation.onOrAfter];
  const days = [
    formEarliestDate(validation, now),
    typeof other === 'string' && isIsoDate(other) ? other : undefined,
  ].filter((day) => day !== undefined);
  return days.sort().at(-1);
}
