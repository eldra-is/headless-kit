import { describe as suite, expect, it } from 'vitest';
import { describe } from '../description';

const text = (value: string, ...marks: string[]) => ({
  type: 'text',
  text: value,
  marks: marks.map((type) => ({ type })),
});
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });
const list = (...items: unknown[]) => ({
  type: 'bulletList',
  content: items.map((item) => ({ type: 'listItem', content: [item] })),
});

suite('what is written about a product', () => {
  it('takes the facts at its end for the table', () => {
    const about = paragraph(text('A good hammer.'));
    const facts = list(
      paragraph(text('Weight:', 'bold'), text(' 1.4 kg')),
      paragraph(text('Handle', 'bold'), text(': oak'))
    );
    expect(describe({ content: [about, facts, paragraph()] }, '')).toEqual({
      about: { type: 'doc', content: [about] },
      specs: [
        { label: 'Weight', value: '1.4 kg' },
        { label: 'Handle', value: 'oak' },
      ],
    });
  });

  it('leaves a list that is not all facts in the text', () => {
    const mixed = list(
      paragraph(text('Weight:', 'bold'), text(' 1 kg')),
      paragraph(text('Strong'))
    );
    expect(describe({ content: [mixed] }, '')).toEqual({
      about: { type: 'doc', content: [mixed] },
      specs: [],
    });
  });

  it('falls back to the plain text, and to nothing', () => {
    expect(describe(undefined, 'Plain.').about).toEqual({
      type: 'doc',
      content: [paragraph({ type: 'text', text: 'Plain.' })],
    });
    expect(describe({ content: [] }, ' ')).toEqual({ about: null, specs: [] });
  });
});
