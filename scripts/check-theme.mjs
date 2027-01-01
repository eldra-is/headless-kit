#!/usr/bin/env node
// Every gate of the themes beside the starter, whose own are `pnpm check`: the shared files, lint and
// format, types, tests, Storybook, and the site template packed, unpacked and built as Eldra builds it.
//
//   pnpm check-themes [<id>…]      all of them without an id
//
// `--quick` leaves out Storybook and the packing, which take most of the time. `--base <ref>` also holds
// the template against its published versions (`check-template-release`), which needs GitHub.
// `--list [--base <ref>]` prints, for CI, which themes a change since there reaches.
//
// Needs the kit built (`pnpm build`) and Chromium.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, run } from './lib/localPackages.mjs';
import { themeDirOf, themeIds, themeName } from './lib/themes.mjs';
import { reachedThemes } from './lib/themeScope.mjs';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: 'string' },
    list: { type: 'boolean', default: false },
    quick: { type: 'boolean', default: false },
  },
});

if (options.list) {
  const changed =
    options.base === undefined
      ? ['package.json']
      : run('git', ['diff', '--name-only', `${options.base}...HEAD`], ROOT).split('\n');
  console.log(JSON.stringify(reachedThemes(themeIds(), changed)));
  process.exit(0);
}

const ids = positionals.length > 0 ? positionals : themeIds();
const missing = ids.filter((id) => !existsSync(themeDirOf(id)));
if (missing.length > 0) {
  console.error(`there is no theme ${missing.join(', ')}: ${themeIds().join(', ') || 'none yet'}`);
  process.exit(1);
}

const results = [];
for (const id of ids) {
  const dir = `examples/theme-${id}`;
  const work = mkdtempSync(join(tmpdir(), 'headless-kit-theme-'));
  const packed = join(work, 'template.bundle');
  const own = (...args) => ['pnpm', ['--filter', themeName(id), ...args]];
  const script = (name, ...args) => ['node', [`scripts/${name}.mjs`, ...args]];
  const gates = [
    ['the shared files are as they are', script('sync-theme-shared', '--check', id)],
    ['the template has its form', script('check-templates')],
    ['lint', ['pnpm', ['exec', 'oxlint', dir]]],
    ['format', ['pnpm', ['exec', 'oxfmt', '--check', dir, `templates/${id}`]]],
    // Before the tests: they read the manifest and the tsconfig this makes.
    ['the blocks and pages are valid', own('exec', 'nuxi', 'prepare')],
    // By its file: pnpm links `eldra-theme` only when the package was built before the install.
    ['the manifest', own('exec', 'node', join(ROOT, 'packages/theme-cli/dist/cli.js'), 'manifest')],
    ['types', own('typecheck')],
    ['tests', own('test')],
    ...(options.quick
      ? []
      : [
          ['Storybook', own('build-storybook', '--quiet')],
          ...(existsSync(join(themeDirOf(id), 'looks.json'))
            ? [['every page and block in every look', script('check-looks', id)]]
            : []),
          [
            'the template packs and builds',
            script('publish-templates', 'pack', '--local', '--only', id, '--out', packed),
          ],
        ]),
    ...(options.base === undefined
      ? []
      : [
          [
            'a published version is unchanged',
            script(
              'check-template-release',
              '--only',
              id,
              '--base',
              options.base,
              '--packed',
              packed
            ),
          ],
        ]),
  ];
  for (const [gate, [command, args]] of gates) {
    const started = Date.now();
    const { status, stdout, stderr } = spawnSync(command, args, {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    const seconds = Math.round((Date.now() - started) / 1000);
    results.push({ id, gate, passed: status === 0 });
    console.log(`${status === 0 ? 'ok    ' : 'FAILED'} ${id}: ${gate} (${seconds} s)`);
    if (status !== 0) console.log(`${stdout}\n${stderr}`);
    else for (const note of stdout.match(/^note: .*$/gm) ?? []) console.log(`  ${note}`);
  }
  rmSync(work, { recursive: true, force: true });
}

const failed = results.filter(({ passed }) => !passed);
console.log(
  failed.length === 0
    ? `${ids.length} themes pass every gate`
    : `failed: ${failed.map(({ id, gate }) => `${id}: ${gate}`).join('; ')}`
);
process.exit(failed.length === 0 ? 0 : 1);
