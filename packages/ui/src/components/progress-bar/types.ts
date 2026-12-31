export type ProgressBarTone = 'primary' | 'success' | 'warning' | 'danger';

/** The parts a consumer can restyle through `classes`. The root, which is the track, takes `class`. */
export type ProgressBarPart = 'fill';

export interface ProgressBarProps {
  /** How much is used or done. Clamped to between 0 and `max`. */
  value: number;
  /** The value that fills the bar. `100` by default; at 0 or below the bar stays empty. */
  max?: number;
  /** The accessible name, such as "Seats used". The bar draws no text itself. */
  ariaLabel: string;
  /** Read out instead of a percentage, such as "8 of 10 seats". */
  valueText?: string;
  /** Fill colour. Never the only signal: say the state in text next to the bar too. */
  tone?: ProgressBarTone;
  /** Per-part classes, appended to the part's own (they win by cascade layer). */
  classes?: Partial<Record<ProgressBarPart, string>>;
}
