#!/usr/bin/env node
// Publishes the site templates: a version that `templates/<id>/template.json` names and that is not
// published yet becomes a commit of its own with the tag `site-template/<id>/<version>`, and
// `templates.json` on the branch `site-templates` lists it. `withdrawn` is brought over too, and a
// template whose folder is gone is taken off the list. Run again it does nothing, and it completes a
// run that died in between.
//
//   node scripts/publish-templates.mjs plan   what there is to do, with nothing installed
//   node scripts/publish-templates.mjs pack --out <file>    packs and proves the new versions
//   node scripts/publish-templates.mjs push --from <file>   pushes them, then the list
//   node scripts/publish-templates.mjs        all three
//
// `--only <id>` packs one template, which is how a theme's own job in CI proves it; it pushes nothing.
//
// `.github/workflows/publish-templates.yml` runs the steps in two jobs, so the token that may push
// (`SITE_TEMPLATES_TOKEN`) is never in the one that installs and builds a theme.
//
// `--remote <url>` is another repository than GitHub's, for trying it against a local bare one.
// `--dry-run` pushes nothing. `--local` takes the kit packages from this workspace's dist (build first)
// in place of npm's and allows uncommitted changes; without `--remote` it packs every template,
// whatever is published, and pushes nothing (`pnpm template-smoke`).
import { appendFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { REPOSITORY_URL } from '../packages/theme-cli/src/siteTemplates.mjs';
import { kitPackagesOf, unreleasedKit } from './lib/kitReleased.mjs';
import { ROOT, run } from './lib/localPackages.mjs';
import { BUILD_DEV_DEPENDENCIES } from './lib/templateFormat.mjs';
import {
  gitIn,
  nextList,
  publish,
  publishedCommit,
  readBundle,
  readRemote,
  scratchRepository,
  writeBundle,
} from './lib/templatesGit.mjs';
import { readTemplates } from './lib/templates.mjs';

/** A release's tags are made by a workflow that starts with this one. */
const TAG_WAIT_MS = 10 * 60_000;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    remote: { type: 'string' },
    out: { type: 'string' },
    from: { type: 'string' },
    only: { type: 'string' },
    local: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});
const [step = 'all'] = positionals;
const remote = options.remote ?? REPOSITORY_URL;
const token = process.env.SITE_TEMPLATES_TOKEN;
/** `--local` alone looks at nothing that is published. */
const onlyTrying = options.local && options.remote === undefined;

const work = realpathSync(mkdtempSync(join(tmpdir(), 'headless-kit-templates-')));
try {
  const { templates, errors } = readTemplates();
  if (errors.length > 0) throw new Error(errors.join('\n'));
  if (options.only !== undefined && (step !== 'pack' || !only(templates).length)) {
    throw new Error(`--only ${options.only}: it names a template, for the step pack`);
  }
  const git = scratchRepository(join(work, 'git'), step === 'push' ? token : undefined);
  if (step === 'push') push(git, templates, readPacked(git));
  else if (step === 'plan') await plan(git, templates);
  else if (step === 'pack' || step === 'all') {
    const packed = await pack(git, only(templates));
    if (step === 'all' && !onlyTrying) push(git, templates, packed);
  } else throw new Error(`there is no step "${step}": plan, pack or push`);
} catch (error) {
  console.error(String(error.stdout ?? ''), String(error.stderr ?? ''), error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}

/** The templates, or the one `--only` names. */
function only(templates) {
  return options.only === undefined ? templates : templates.filter(({ id }) => id === options.only);
}

/** The templates to pack, and the ones that have to wait for a release of the kit. */
async function toPack(git, templates) {
  if (onlyTrying) return { fresh: templates, published: undefined };
  const published = readRemote(git, remote);
  const missing = templates.filter(
    ({ id, template }) => publishedCommit(published, id, template.version) === undefined
  );
  if (options.local) return { fresh: missing, published };
  const fresh = [];
  for (const entry of missing) {
    const packages = kitPackagesOf(ROOT, entry.themeDir, BUILD_DEV_DEPENDENCIES);
    const unreleased = await unreleasedKit(gitIn(ROOT), remote, packages, {
      waitMs: TAG_WAIT_MS,
      log: console.log,
    });
    if (unreleased.length === 0) fresh.push(entry);
    else {
      notice(
        `${entry.id} ${entry.template.version} is not published yet: ${unreleased.join('; ')}. ` +
          'It is published when the release pull request is merged.'
      );
    }
  }
  return { fresh, published };
}

async function plan(git, templates) {
  const { fresh, published } = await toPack(git, templates);
  const described = templates.map(({ template }) => template);
  const tagged = described.filter(
    ({ id, version }) =>
      published?.tagged(id, version) !== undefined &&
      publishedCommit({ ...published, tagged: () => undefined }, id, version) === undefined
  );
  const list = published?.list ?? { formatVersion: 1, templates: [] };
  const push =
    fresh.length > 0 ||
    tagged.length > 0 ||
    JSON.stringify(nextList(list, described, [])) !== JSON.stringify(list);
  for (const { id, template } of fresh) console.log(`${id} ${template.version}: to be published`);
  for (const { id, version } of tagged) console.log(`${id} ${version}: tagged, to be listed`);
  if (!push) console.log('nothing to publish');
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `pack=${fresh.length > 0}\npush=${push}\n`);
  }
}

async function pack(git, templates) {
  const { fresh, published } = await toPack(git, templates);
  const packed = new Map();
  if (fresh.length === 0) {
    console.log('nothing to pack');
    return packed;
  }
  const commit = kitCommit();
  const { localKit, packTemplate } = await import('./lib/packTemplate.mjs');
  const local = options.local ? await localKit(work) : undefined;
  for (const entry of fresh) {
    packed.set(entry.id, await packTemplate(entry, { git, commit, published, work, local }));
    console.log(`${entry.id} ${entry.template.version}: packed as ${packed.get(entry.id)}`);
  }
  if (options.out !== undefined) {
    const file = resolve(options.out);
    mkdirSync(dirname(file), { recursive: true });
    writeBundle(
      git,
      [...packed].map(([id, made]) => ({ id, commit: made })),
      file
    );
    console.log(file);
  }
  return packed;
}

function readPacked(git) {
  return options.from === undefined ? new Map() : readBundle(git, resolve(options.from));
}

function push(git, templates, packed) {
  if (options['dry-run']) {
    console.log('nothing is pushed: --dry-run');
    return;
  }
  if (options.remote === undefined && !token) {
    throw new Error('only the workflow publishes to GitHub; use --remote for another repository');
  }
  const done = publish(
    git,
    remote,
    templates.map(({ template }) => template),
    packed
  );
  console.log(done.length === 0 ? 'nothing to publish' : done.join('\n'));
}

/** The commit a version is built from, which its `template.json` names. */
function kitCommit() {
  const commit = run('git', ['rev-parse', 'HEAD'], ROOT).trim();
  if (!options.local && run('git', ['status', '--porcelain'], ROOT).trim() !== '') {
    throw new Error('there are uncommitted changes, so no commit says what would be published');
  }
  return commit;
}

function notice(text) {
  console.log(process.env.GITHUB_ACTIONS ? `::notice title=Site templates::${text}` : text);
}
