import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '../..');

const LOCAL_KIT = '.local-kit';

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const writeJson = (path, value) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

/** Runs a command and answers its stdout; what it printed is on the error when it fails. */
export function run(command, args, cwd, env = process.env) {
  return execFileSync(command, args, {
    cwd,
    env,
    encoding: 'utf8',
    stdio: 'pipe',
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** Packs every public package of the workspace from its dist: name to `{ version, tarball }`. */
export function packWorkspace(outDir) {
  const packed = new Map();
  for (const directory of readdirSync(join(ROOT, 'packages'))) {
    const packageDir = join(ROOT, 'packages', directory);
    const pkg = readJson(join(packageDir, 'package.json'));
    if (pkg.private) continue;
    run('pnpm', ['pack', '--pack-destination', outDir], packageDir);
    const file = `${pkg.name.replace('@', '').replace('/', '-')}-${pkg.version}.tgz`;
    packed.set(pkg.name, { version: pkg.version, tarball: join(outDir, file) });
  }
  return packed;
}

/**
 * Makes a theme install this commit's packages in place of the published ones, which npm either lacks
 * or has with other contents. The tarballs go inside the theme, so it installs wherever it is moved.
 */
export function useLocalPackages(themeDir, packed) {
  const path = join(themeDir, 'pnpm-workspace.yaml');
  mkdirSync(join(themeDir, LOCAL_KIT));
  const overrides = [...packed].map(([name, { tarball }]) => {
    copyFileSync(tarball, join(themeDir, LOCAL_KIT, basename(tarball)));
    return `  '${name}': 'file:./${LOCAL_KIT}/${basename(tarball)}'`;
  });
  writeFileSync(
    path,
    readFileSync(path, 'utf8').replace(/^overrides:$/m, `overrides:\n${overrides.join('\n')}`)
  );
}
