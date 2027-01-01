import { expect, it } from 'vitest';
import { describe as split } from '../parts/describe';

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const h = (text: string) => ({
  type: 'heading',
  attrs: { level: 3 },
  content: [{ type: 'text', text }],
});

it('folds every part that has a heading, and keeps what stands before the first', () => {
  const { about, parts } = split(
    { type: 'doc', content: [p('Warm.'), h('Care'), p('Wash cold.'), h('Empty')] },
    ''
  );
  expect(about?.content).toEqual([p('Warm.')]);
  expect(parts).toEqual([{ title: 'Care', doc: { type: 'doc', content: [p('Wash cold.')] } }]);
});

it('takes plain text, and nothing at all', () => {
  expect(split(undefined, ' Warm. ').about?.content).toEqual([p('Warm.')]);
  expect(split({ type: 'doc', content: [] }, '')).toEqual({ about: null, parts: [] });
});
