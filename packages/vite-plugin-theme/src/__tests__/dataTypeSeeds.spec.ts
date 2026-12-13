import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { validateDataTypeSeeds } from '../dataTypeSeeds';
import { scanTheme } from '../scan';
import type { DeclaredDataTypeSeed } from '../types';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

const prescription = (): DeclaredDataTypeSeed => ({
  key: 'prescription',
  name: { 'is-IS': 'Gleraugnaforskrift', 'en-US': 'Prescription' },
  usedOn: ['PRODUCTS', 'ACCOUNTS'],
  entries: 'MANY',
  fields: [
    {
      key: 'sphere',
      type: 'DECIMAL',
      required: true,
      sensitive: true,
      label: { 'is-IS': 'Kúla', 'en-US': 'Sphere' },
      validation: { min: -20, max: 20 },
    },
    {
      key: 'eye',
      type: 'SINGLE_CHOICE',
      required: true,
      sensitive: false,
      label: { 'en-US': 'Eye' },
      options: [
        { key: 'left', label: { 'en-US': 'Left' } },
        { key: 'right', label: { 'en-US': 'Right' } },
      ],
    },
    {
      key: 'notes',
      type: 'TEXT',
      required: false,
      sensitive: false,
      label: { 'en-US': 'Notes' },
      help: { 'en-US': 'Anything the optician should know' },
      validation: { max: 120, pattern: '[A-Za-z ]*' },
    },
  ],
});

const validate = (seeds: unknown) => {
  const errors: string[] = [];
  const out = validateDataTypeSeeds(seeds as DeclaredDataTypeSeed[], errors);
  return { out, errors };
};

const withSeed = (change: (seed: Record<string, unknown>) => void) => {
  const seed = prescription() as unknown as Record<string, unknown>;
  change(seed);
  return validate([seed]).errors.join('\n');
};

describe('validateDataTypeSeeds', () => {
  it('passes a valid seed through, uses in their fixed order', () => {
    const seed = prescription();
    seed.usedOn = ['ACCOUNTS', 'PRODUCTS'];
    const { out, errors } = validate([seed]);

    expect(errors).toEqual([]);
    expect(out).toEqual([{ ...prescription(), usedOn: ['PRODUCTS', 'ACCOUNTS'] }]);
  });

  it('treats absent and empty as no seeds', () => {
    expect(validate(undefined)).toEqual({ out: [], errors: [] });
    expect(validate([])).toEqual({ out: [], errors: [] });
  });

  it.each([
    [
      'an uppercase key',
      (s: Record<string, unknown>) => (s.key = 'Prescription'),
      'dataTypeSeeds[0].key',
    ],
    ['no name', (s: Record<string, unknown>) => delete s.name, 'dataTypeSeeds[0].name'],
    [
      'a use Core does not know',
      (s: Record<string, unknown>) => (s.usedOn = ['BOOKINGS']),
      'usedOn',
    ],
    ['no use', (s: Record<string, unknown>) => (s.usedOn = []), 'needs at least one'],
    [
      'bad entries',
      (s: Record<string, unknown>) => (s.entries = 'SOME'),
      'entries — must be ONE or MANY',
    ],
    ['no fields', (s: Record<string, unknown>) => (s.fields = []), 'dataTypeSeeds[0].fields'],
    [
      'an unknown seed key',
      (s: Record<string, unknown>) => (s.extra = true),
      'extra — unknown key',
    ],
  ])('refuses %s', (_name, change, reason) => {
    expect(withSeed(change)).toContain(reason);
  });

  const field = (index: number, change: (f: Record<string, unknown>) => void) =>
    withSeed((seed) => change((seed.fields as Record<string, unknown>[])[index]!));

  it.each([
    [
      'a field key with a hyphen',
      0,
      (f: Record<string, unknown>) => (f.key = 'sphere-power'),
      '.key',
    ],
    ['an unknown type', 0, (f: Record<string, unknown>) => (f.type = 'FILE'), '.type'],
    ['a choice without options', 1, (f: Record<string, unknown>) => delete f.options, 'options'],
    ['options on a decimal', 0, (f: Record<string, unknown>) => (f.options = []), 'only a choice'],
    [
      'a pattern on a decimal',
      0,
      (f: Record<string, unknown>) => (f.validation = { pattern: 'x' }),
      'pattern',
    ],
    [
      'a fractional text length',
      2,
      (f: Record<string, unknown>) => (f.validation = { min: 1.5 }),
      'whole number',
    ],
    [
      'min above max',
      0,
      (f: Record<string, unknown>) => (f.validation = { min: 5, max: 1 }),
      'min exceeds max',
    ],
    [
      'a lookaround',
      2,
      (f: Record<string, unknown>) => (f.validation = { pattern: '(?=a)a' }),
      'lookaround',
    ],
    [
      'validation on a date',
      2,
      (f: Record<string, unknown>) => {
        f.type = 'DATE';
        f.validation = { min: 1 };
      },
      'takes no validation',
    ],
    [
      'a non-boolean flag',
      0,
      (f: Record<string, unknown>) => (f.sensitive = 'yes'),
      'sensitive — must be',
    ],
    ['a label in no locale', 0, (f: Record<string, unknown>) => (f.label = {}), '.label'],
  ])('refuses %s', (_name, index, change, reason) => {
    expect(field(index, change)).toContain(reason);
  });

  it('refuses a duplicate type key and a duplicate field key', () => {
    expect(validate([prescription(), prescription()]).errors.join('\n')).toContain('duplicate key');
    expect(
      withSeed((seed) => {
        const fields = seed.fields as Record<string, unknown>[];
        fields[1]!.key = 'sphere';
      })
    ).toContain('fields[1].key — duplicate key');
  });

  it('caps the seeds at 16', () => {
    const many = Array.from({ length: 17 }, (_, i) => ({ ...prescription(), key: `type-${i}` }));
    expect(validate(many).errors.join('\n')).toContain('exceeds 16');
  });
});

describe('scanTheme dataTypeSeeds', () => {
  it('writes the seeds into the manifest', () => {
    const { manifest, errors } = scanTheme({
      themeDir: fixture('valid-theme'),
      dataTypeSeeds: [prescription()],
    });

    expect(errors).toEqual([]);
    expect(manifest?.dataTypeSeeds).toEqual([prescription()]);
  });

  it('leaves the key out when the theme seeds no data types', () => {
    const { manifest } = scanTheme({ themeDir: fixture('valid-theme') });

    expect(manifest).not.toBeNull();
    expect(manifest && 'dataTypeSeeds' in manifest).toBe(false);
  });

  it('reports a bad seed as a scan error and writes no manifest', () => {
    const { manifest, errors } = scanTheme({
      themeDir: fixture('valid-theme'),
      dataTypeSeeds: [{ ...prescription(), key: 'Bad' }],
    });

    expect(manifest).toBeNull();
    expect(errors.join('\n')).toContain('dataTypeSeeds[0].key');
  });
});
