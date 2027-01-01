import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { catalogErrors, fillPhotos, seedErrors } from '../lib/demoFormat.mjs';
import { photoIds, scanSeeds } from '../lib/demoSeeds.mjs';
import { ROOT } from '../lib/localPackages.mjs';
import { readTemplate, templateIds, templatePaths } from '../lib/templates.mjs';

const withDemo = templateIds().filter((id) => existsSync(join(templatePaths(id).dir, 'demo')));

describe.each(withDemo)('the demo data of %s', (id) => {
  const { dir, themeDir, errors } = readTemplate(id);
  const read = (name) => readFileSync(join(dir, 'demo', name), 'utf8');
  const catalog = JSON.parse(read('catalog.json'));
  const seeds = JSON.parse(read('seeds.json'));

  it('has the form Core reads', () => {
    expect(errors).toEqual([]);
  });

  // In Node itself: it reads the theme's `app/templates.ts`, whose tsconfig Vite wants from Nuxt.
  it('is up to date', () => {
    execFileSync('node', [join(ROOT, 'scripts', 'build-demo-seeds.mjs'), id, '--check']);
  });

  it.each([
    ['every photo in place', photoIds(catalog)],
    ['some of the photos', Object.fromEntries(Object.entries(photoIds(catalog)).slice(0, 1))],
    ['no photo at all', {}],
  ])("passes the theme's own scan with %s", (_name, ids) => {
    const filled = fillPhotos(seeds, ids);
    expect(JSON.stringify(filled)).not.toContain('demo-photo:');
    expect(scanSeeds(themeDir, filled)).toEqual([]);
  });

  it('would be refused with a placeholder left in, so the scan does look at the photos', () => {
    expect(scanSeeds(themeDir, seeds).join('\n')).toMatch(/media values must be/);
  });

  // Northwind's README.md is where the form of the demo data is written down.
  it.runIf(id === 'northwind')(
    'is described in README.md by examples that have the same form',
    () => {
      const readme = readFileSync(join(dir, 'README.md'), 'utf8');
      const [example, exampleSeeds] = [...readme.matchAll(/```json\n([\s\S]*?)```/g)].map(
        ([, code]) => JSON.parse(code)
      );
      const images = [{ name: 'mug.webp', bytes: Buffer.from('RIFF0000WEBP') }];
      expect(catalogErrors(example, images, '`mug.webp` CC0 1.0')).toEqual([]);
      expect(seedErrors(exampleSeeds, catalog)).toEqual([]);
      expect(Object.keys(exampleSeeds)).toEqual(Object.keys(seeds));
      expect(Object.keys(example)).toEqual(Object.keys(catalog));
    }
  );

  it('writes no long dash or middle dot', () => {
    expect(read('seeds.json') + read('catalog.json')).not.toMatch(/[–—·]/);
  });
});
