import { describe, expect, it } from 'vitest';
import { selectValue } from '../selectValue';
import { encodeStega } from '../stega';

describe('selectValue', () => {
  it('reads the option from both shapes, with the preview marks taken off', () => {
    const marked = encodeStega('news', { entryId: 'e', fieldPath: 'kind.value', locale: null });
    expect(selectValue({ value: 'news', label: 'Fréttir' })).toBe('news');
    expect(selectValue({ value: marked, label: 'Fréttir' })).toBe('news');
    expect(selectValue('news')).toBe('news');
  });

  it.each([[null], [undefined], [''], [3], [{ value: 'news' }], [[{ value: 'a', label: 'A' }]]])(
    'answers null for %j',
    (value) => {
      expect(selectValue(value)).toBeNull();
    }
  );
});
