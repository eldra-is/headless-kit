import { describe, expect, it } from 'vitest';
import { KIT_TRANSPILE_PATTERN, addKitTranspile } from '../src/kitTranspile';

describe('addKitTranspile', () => {
  it('adds the kit pattern once and keeps what the theme already listed', () => {
    const transpile: (string | RegExp)[] = ['some-lib'];
    addKitTranspile(transpile);
    addKitTranspile(transpile);
    expect(transpile).toEqual(['some-lib', KIT_TRANSPILE_PATTERN]);
  });

  it('leaves a theme that already transpiles the kit alone', () => {
    const transpile: (string | RegExp)[] = [/@eldrajs\//];
    addKitTranspile(transpile);
    expect(transpile).toHaveLength(1);
  });

  it('matches every kit package path', () => {
    expect(KIT_TRANSPILE_PATTERN.test('node_modules/@eldrajs/theme-vue/dist/index.mjs')).toBe(true);
    expect(KIT_TRANSPILE_PATTERN.test('node_modules/vue/dist/vue.mjs')).toBe(false);
  });
});
