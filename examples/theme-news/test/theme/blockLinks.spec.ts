import { describe, expect, it } from 'vitest';
import { deadLinks } from '../support/deadLinks';

/** What Studio writes when an author inserts a block (`blocks/<id>/mock.json`). */
const mocks = Object.entries(
  import.meta.glob('../../blocks/*/mock.json', { eager: true, import: 'default' })
).map(([path, mock]) => [path.split('/').at(-2)!, mock] as const);

describe('the links a block starts with', () => {
  it.each(mocks)('%s links only to pages the theme seeds', (apiId, mock) => {
    expect(deadLinks(mock, apiId)).toEqual([]);
  });
});
