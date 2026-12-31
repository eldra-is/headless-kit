import { stripStega } from './stega';

/**
 * A resolved `select` field's public-read shape: the CMS gateway replaces
 * the stored plain string with `{ value, label }` so a schema-blind consumer
 * can show a human label.
 * Themes only ever declare `select` fields as their plain value union
 * (`variant?: 'primary' | 'subtle' | 'split'`, generated from `block.json`),
 * so every `Block.vue` compares `data.variant` against those literals
 * directly — never against this wrapper. Left unprojected, every variant
 * (and any other select-typed) field always fails that comparison and a
 * block silently renders its default/no-variant markup forever, in preview
 * and in production alike.
 *
 * This shape check alone is not enough to unwrap: a theme-authored composite
 * field can legitimately declare two string sub-fields literally named
 * `value`/`label` (a stat/metric field, a generic chip). Every call site
 * must additionally confirm, via `isBlockFieldSelect`, that the *registered*
 * field at this path really is `type: "select"` before unwrapping.
 */
export function looksLikeSelectValue(value: unknown): value is { value: string; label: string } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    Object.keys(record).length === 2 &&
    typeof record.value === 'string' &&
    typeof record.label === 'string'
  );
}

/**
 * The stored option of a `select` field on an entry a theme reads itself (`client.getEntries`):
 * `'news'` from `{ value: 'news', label: 'News' }`. A block's own select fields arrive as the plain
 * option already, and a plain string is answered as it is, so it is safe on either. `null` when
 * nothing is selected or the value is not a select.
 */
export function selectValue(value: unknown): string | null {
  const option = looksLikeSelectValue(value) ? value.value : value;
  if (typeof option !== 'string') return null;
  const plain = stripStega(option).trim();
  return plain === '' ? null : plain;
}
