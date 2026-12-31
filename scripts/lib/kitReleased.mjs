import { join } from 'node:path';
import { readJson } from './localPackages.mjs';

// A template names exact versions of the kit's packages, while the starter is built and tested against
// what is on main. So one is published only from a commit whose packages are all released as they are.

/** The kit packages a project uses, with those they use themselves: name to directory and version. */
export function kitPackagesOf(root, themeDir, only) {
  const config = readJson(join(root, 'release-please-config.json')).packages;
  const known = new Map(
    Object.entries(config).map(([dir, { component }]) => {
      const pkg = readJson(join(root, dir, 'package.json'));
      return [pkg.name, { name: pkg.name, dir, component, pkg }];
    })
  );
  const theme = readJson(join(themeDir, 'package.json'));
  const found = new Map();
  const visit = (names) => {
    for (const name of names) {
      if (!name.startsWith('@eldrajs/') || found.has(name)) continue;
      const kit = known.get(name);
      if (kit === undefined) throw new Error(`${name} is no package the kit releases`);
      found.set(name, kit);
      visit(Object.keys(kit.pkg.dependencies ?? {}));
    }
  };
  visit([
    ...Object.keys(theme.dependencies ?? {}),
    ...Object.keys(theme.devDependencies ?? {}).filter((name) => only.includes(name)),
  ]);
  return [...found.values()].map(({ name, dir, component, pkg }) => ({
    name,
    dir,
    version: pkg.version,
    tag: `${component}-v${pkg.version}`,
  }));
}

const NOT_SHIPPED =
  /(^|\/)(__tests__|__screenshots__|test|tests|stories|docs)\/|\.(spec|test|stories)\.[a-z]+$|\.md$|(^|\/)vitest\.[^/]*$/;
/** What of a package.json only matters inside this repository. */
const NOT_INSTALLED = ['devDependencies', 'scripts'];

/**
 * The packages that ship something else at HEAD than their released version, with what changed. The
 * release that has just been merged gets its tags a moment later, so a missing one is waited for.
 */
export async function unreleasedKit(
  git,
  remote,
  packages,
  { waitMs = 0, everyMs = 15_000, log = () => {} } = {}
) {
  const deadline = Date.now() + waitMs;
  let tags;
  for (;;) {
    const refs = packages.map(({ tag }) => `refs/tags/${tag}`);
    tags = new Map(
      git
        .run('ls-remote', remote, ...refs)
        .split('\n')
        .filter(Boolean)
        .map((line) => line.split('\t').reverse())
    );
    const missing = refs.filter((ref) => !tags.has(ref));
    if (missing.length === 0 || Date.now() >= deadline) break;
    log(`waiting for ${missing.join(', ')}`);
    await new Promise((done) => setTimeout(done, everyMs));
  }

  return packages.flatMap(({ name, dir, version, tag }) => {
    const ref = `refs/tags/${tag}`;
    if (!tags.has(ref)) return [`${name} ${version} has no release`];
    git.run('fetch', '-q', '--no-tags', remote, ref);
    const released = tags.get(ref);
    const changed = git
      .run('diff', '--name-only', '--no-renames', released, 'HEAD', '--', dir)
      .split('\n')
      .filter((path) => path !== '' && !NOT_SHIPPED.test(path.slice(dir.length + 1)))
      .filter((path) => path !== `${dir}/package.json` || !sameInstalled(git, released, path));
    return changed.length === 0
      ? []
      : [
          `${name} has changes since ${version} (${changed[0]}${changed.length > 1 ? ` and ${changed.length - 1} more` : ''})`,
        ];
  });
}

function sameInstalled(git, released, path) {
  const [before, after] = [released, 'HEAD'].map((commit) => {
    const pkg = JSON.parse(git.run('show', `${commit}:${path}`));
    for (const key of NOT_INSTALLED) delete pkg[key];
    return JSON.stringify(pkg);
  });
  return before === after;
}
