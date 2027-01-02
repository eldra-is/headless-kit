import { expect, it } from 'vitest';
import { longWord } from '../app/utils/longWord';

it('counts the letters of the longest word', () => {
  expect(longWord('Kvöldmatur við gluggann')).toEqual({ '--letters': 10 });
  expect(longWord('Fjölskyldu-herbergi')).toEqual({ '--letters': 10 });
  expect(longWord('')).toEqual({ '--letters': 1 });
});
