import { expect, it } from 'vitest';
import { longWord } from '../app/utils/longWord';

it('counts the longest word of a heading', () => {
  expect(longWord('Kvenkápur og stuttermabolir')).toEqual({ '--letters': 14 });
  expect(longWord(undefined)).toEqual({ '--letters': 1 });
});
