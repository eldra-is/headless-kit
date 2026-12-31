import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  FORMAT_VERSION,
  isCommit,
  LIMITS,
  LIST_BRANCH,
  LIST_FILE,
  newestFirst,
  openTemplate,
  parseList,
  tagOf,
  versionsOf,
} from '../../packages/theme-cli/src/siteTemplates.mjs';

// The git side of publishing site templates: a version is an orphan commit with a tag, and the list is
// a file on a branch of its own. Everything is made in a scratch repository with git's plumbing, so
// neither the checkout nor any ignore, attribute or line-ending rule has a say in what is published.
// Only git and Node: the job that pushes installs nothing.

const IDENTITY = { name: 'Eldra site templates', email: 'noreply@eldra.is' };
const LIST_README = `# Eldra's published site templates

\`${LIST_FILE}\` lists every published version of Eldra's site templates, each with the commit that holds
it. \`scripts/publish-templates.mjs\` on \`main\` writes it; do not edit it here.
`;

/** A git repository for scratch work. \`token\` is for GitHub, and is on no command line. */
export function gitIn(dir, token) {
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: IDENTITY.name,
    GIT_AUTHOR_EMAIL: IDENTITY.email,
    GIT_COMMITTER_NAME: IDENTITY.name,
    GIT_COMMITTER_EMAIL: IDENTITY.email,
    GIT_TERMINAL_PROMPT: '0',
  };
  const settings = [
    ['core.hooksPath', '/dev/null'],
    ['gc.auto', '0'],
  ];
  if (token) {
    const login = Buffer.from(`x-access-token:${token}`).toString('base64');
    settings.push(['http.https://github.com/.extraheader', `AUTHORIZATION: basic ${login}`]);
  }
  env.GIT_CONFIG_COUNT = String(settings.length);
  for (const [index, [key, value]] of settings.entries()) {
    env[`GIT_CONFIG_KEY_${index}`] = key;
    env[`GIT_CONFIG_VALUE_${index}`] = value;
  }
  const raw = (args, input, extra) =>
    execFileSync('git', args, {
      cwd: dir,
      env: { ...env, ...extra },
      input,
      stdio: ['pipe', 'pipe', 'pipe'],
      maxBuffer: 1024 * 1024 * 1024,
    });
  return { dir, raw, run: (...args) => raw(args).toString('utf8').trim() };
}

export function scratchRepository(dir, token) {
  mkdirSync(dir, { recursive: true });
  const git = gitIn(dir, token);
  git.run('init', '-q', '--bare');
  return git;
}

/** Every file under `folder` by its path; anything that is no plain file is an error. */
function filesUnder(folder, prefix = '') {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return filesUnder(join(folder, entry.name), `${path}/`);
    if (!entry.isFile()) throw new Error(`${path} is no plain file`);
    return [path];
  });
}

/** An orphan commit whose tree is exactly the files of `folder`. */
export function commitFolder(git, folder, message) {
  const paths = filesUnder(folder).sort();
  if (paths.some((path) => /["\n]/.test(path)))
    throw new Error('a file has a name git would quote');
  const objects = git
    .raw(
      ['hash-object', '-w', '--no-filters', '--stdin-paths'],
      paths.map((path) => `${join(folder, path)}\n`).join('')
    )
    .toString()
    .trim()
    .split('\n');
  return commitEntries(
    git,
    paths.map((path, index) => {
      const executable = (lstatSync(join(folder, path)).mode & 0o100) !== 0;
      return { path, object: objects[index], mode: executable ? '100755' : '100644' };
    }),
    message
  );
}

function commitEntries(git, entries, message, parent) {
  const index = { GIT_INDEX_FILE: join(git.dir, 'scratch-index') };
  git.raw(['read-tree', '--empty'], undefined, index);
  git.raw(
    ['update-index', '-z', '--index-info'],
    entries.map(({ path, object, mode }) => `${mode} ${object}\t${path}\0`).join(''),
    index
  );
  const tree = git.raw(['write-tree'], undefined, index).toString().trim();
  return git.run('commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', message);
}

/** Every file of a commit by its path. Only plain files may be in one. */
export function readCommit(git, commit) {
  const entries = git
    .raw(['ls-tree', '-r', '-z', '-l', '--full-tree', commit])
    .toString()
    .split('\0')
    .filter(Boolean)
    .map((line) => {
      const [, mode, object, size, path] = /^(\d+) \w+ (\w+) +(\S+)\t(.*)$/s.exec(line);
      return { mode, object, size: Number(size), path };
    });
  const odd = entries.find(({ mode }) => mode !== '100644' && mode !== '100755');
  if (odd !== undefined) throw new Error(`${odd.path} is no plain file`);
  const rules = entries.find(({ path }) =>
    /(^|\/)\.(gitattributes|gitmodules|lfsconfig)$/.test(path)
  );
  if (rules !== undefined) {
    throw new Error(`${rules.path} would change what git and GitHub hand out of the commit`);
  }
  const bytes = entries.reduce((sum, { size }) => sum + 512 + Math.ceil(size / 512) * 512, 0);
  if (entries.length > LIMITS.unpacked.files) {
    throw new Error(`more than ${LIMITS.unpacked.files} files`);
  }
  if (bytes > LIMITS.unpacked.bytes) throw new Error('more than 200 MB unpacked');

  const out = git.raw(['cat-file', '--batch'], entries.map(({ object }) => `${object}\n`).join(''));
  const files = new Map();
  let at = 0;
  for (const { path, mode, size } of entries) {
    const start = out.indexOf(10, at) + 1;
    files.set(path, { content: out.subarray(start, start + size), executable: mode === '100755' });
    at = start + size + 1;
  }
  return files;
}

/** One version from its commit in this repository, held to everything its readers hold it to. */
export function openCommit(git, commit, id, version) {
  // From the commit itself: a shallow fetch hides its parents from everything else.
  if (/^parent /m.test(git.run('cat-file', 'commit', commit).split('\n\n')[0])) {
    throw new Error(`${id}@${version}: ${commit} has a history, so it is no published version`);
  }
  return openTemplate(readCommit(git, commit), id, version);
}

/** Its commit as GitHub hands it out, which has a size limit of its own. */
export function assertArchiveSize(git, commit) {
  const size = git.raw(['archive', '--format=tar.gz', commit]).length;
  if (size > LIMITS.archiveBytes) throw new Error('the archive of the commit is larger than 40 MB');
  return size;
}

/** What is published at a remote: the list, `null` before there is one, and the tags of versions. */
export function readRemote(git, remote) {
  const refs = new Map(
    git
      .run('ls-remote', remote, `refs/heads/${LIST_BRANCH}`, 'refs/tags/site-template/*')
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('\t').reverse())
  );
  const tip = refs.get(`refs/heads/${LIST_BRANCH}`);
  const tagged = (id, version) => {
    const ref = `refs/tags/${tagOf(id, version)}`;
    return refs.get(`${ref}^{}`) ?? refs.get(ref);
  };
  if (tip === undefined) return { remote, tip, list: null, tagged };
  fetchCommit(git, remote, tip);
  return { remote, tip, list: parseList(git.raw(['show', `${tip}:${LIST_FILE}`])), tagged };
}

export function fetchCommit(git, remote, commit) {
  if (!isCommit(commit)) throw new Error(`"${commit}" is no commit`);
  git.run('fetch', '-q', '--no-tags', '--depth=1', remote, commit);
}

/** The commit a version is published as: listed, or only tagged when a run died before the list. */
export const publishedCommit = ({ list, tagged }, id, version) =>
  versionsOf(list, id).find((published) => published.version === version)?.commit ??
  tagged(id, version);

export function openPublished(git, published, id, version) {
  const commit = publishedCommit(published, id, version);
  fetchCommit(git, published.remote, commit);
  return openCommit(git, commit, id, version);
}

const BUNDLE_REF = (id) => `refs/packed/${id}`;

/** Leaves packed versions (`{ id, commit }`) in one file, for a job of its own to push. */
export function writeBundle(git, packed, file) {
  for (const { id, commit } of packed) git.run('update-ref', BUNDLE_REF(id), commit);
  git.run('bundle', 'create', '-q', file, ...packed.map(({ id }) => BUNDLE_REF(id)));
}

/** The packed commits of a bundle by template id. */
export function readBundle(git, file) {
  git.run('fetch', '-q', '--no-tags', file, 'refs/packed/*:refs/packed/*');
  return new Map(
    git
      .run('for-each-ref', '--format=%(refname) %(objectname)', 'refs/packed/')
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [ref, commit] = line.split(' ');
        return [ref.slice('refs/packed/'.length), commit];
      })
  );
}

/**
 * The list as it should be: the templates there are, each with every version it has had, `added` with
 * them, and `withdrawn` as `template.json` says it now.
 */
export function nextList(list, templates, added) {
  return {
    formatVersion: FORMAT_VERSION,
    templates: templates
      .map(({ id, withdrawn = [] }) => ({
        id,
        versions: [...versionsOf(list, id), ...added.filter((entry) => entry.id === id)]
          .map(({ version, commit, releasedAt }) => ({
            version,
            commit,
            releasedAt,
            ...(withdrawn.includes(version) && { withdrawn: true }),
          }))
          .sort(newestFirst),
      }))
      .filter(({ versions }) => versions.length > 0),
  };
}

/**
 * Brings a remote up to date: a tag for each packed version, then the list. A version whose tag is
 * there already keeps it, whatever was packed since, so a run that died in between is completed by the
 * next. `packed` is the commits of a bundle, already in `git`. Answers a line for each thing it did.
 */
export function publish(git, remote, templates, packed) {
  const published = readRemote(git, remote);
  const done = [];
  const added = [];
  for (const { id, version } of templates) {
    if (versionsOf(published.list, id).some((entry) => entry.version === version)) continue;
    const tagged = published.tagged(id, version);
    const commit = tagged ?? packed.get(id);
    if (commit === undefined) continue;
    if (tagged !== undefined) fetchCommit(git, remote, tagged);
    openCommit(git, commit, id, version);
    if (tagged === undefined) {
      // No force: a tag that has appeared since is never moved, and the run fails.
      git.run('push', '-q', remote, `${commit}:refs/tags/${tagOf(id, version)}`);
    }
    const time = git.run('show', '-s', '--format=%ct', commit);
    const releasedAt = new Date(Number(time) * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
    added.push({ id, version, commit, releasedAt });
    done.push(
      `${id} ${version}: ${tagged ? 'was tagged already, now listed' : 'published'} (${commit})`
    );
  }

  const next = nextList(published.list, templates, added);
  const text = `${JSON.stringify(next, null, 2)}\n`;
  parseList(Buffer.from(text));
  if (JSON.stringify(next) === JSON.stringify(published.list ?? { ...next, templates: [] })) {
    return done;
  }
  const file = (path, content) => ({
    path,
    mode: '100644',
    object: git.raw(['hash-object', '-w', '--stdin'], content).toString().trim(),
  });
  const commit = commitEntries(
    git,
    [file('README.md', LIST_README), file(LIST_FILE, text)],
    added.length > 0
      ? `chore: ${added.map((entry) => `${entry.id} ${entry.version}`).join(', ')}`
      : 'chore: update the list',
    published.tip
  );
  git.run('push', '-q', remote, `${commit}:refs/heads/${LIST_BRANCH}`);
  done.push(`${LIST_FILE} updated on ${LIST_BRANCH}`);
  return done;
}
