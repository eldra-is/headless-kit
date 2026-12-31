#!/usr/bin/env node
// Makes a theme the way a developer does: packs every public package, runs `eldra-theme init` from
// the packed CLI, installs, validates and starts `nuxi dev`, which has to answer a page. Everything
// else in this repository runs a theme inside the workspace, where a scaffold with the wrong
// versions, a refused install script or an import only a bundler can resolve goes unseen.
// Runs against dist, so build first. Needs the npm registry.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEV_TIMEOUT_MS = 180_000;

function run(command, args, cwd) {
  return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: 'pipe' });
}

function packAll(outDir) {
  const packed = new Map();
  for (const directory of readdirSync(join(root, 'packages'))) {
    const packageDir = join(root, 'packages', directory);
    const pkg = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
    if (pkg.private) continue;
    run('pnpm', ['pack', '--pack-destination', outDir], packageDir);
    const file = `${pkg.name.replace('@', '').replace('/', '-')}-${pkg.version}.tgz`;
    packed.set(pkg.name, { version: pkg.version, tarball: join(outDir, file) });
  }
  return packed;
}

function freePort() {
  return new Promise((done, fail) => {
    const server = createServer();
    server.on('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => done(port));
    });
  });
}

/** Starts `nuxi dev` without a gateway and waits for `/` to answer; anything but 200 or 503 fails. */
async function devAnswers(themeDir) {
  const port = await freePort();
  const env = {
    ...process.env,
    ELDRA_GATEWAY_URL: '',
    ELDRA_ORG_ID: '',
    NUXT_TELEMETRY_DISABLED: '1',
  };
  const dev = spawn(
    'pnpm',
    ['exec', 'nuxi', 'dev', '--host', '127.0.0.1', '--port', String(port)],
    {
      cwd: themeDir,
      env,
      detached: true,
    }
  );
  let output = '';
  for (const stream of [dev.stdout, dev.stderr]) stream.on('data', (chunk) => (output += chunk));
  let last = 'no answer';
  try {
    const deadline = Date.now() + DEV_TIMEOUT_MS;
    while (Date.now() < deadline && dev.exitCode === null) {
      try {
        const read = (accept) =>
          fetch(`http://127.0.0.1:${port}/`, {
            headers: { accept },
            signal: AbortSignal.timeout(60_000),
          });
        const response = await read('text/html');
        const body = await response.text();
        // 503 is Nuxt's own "still starting" page.
        if (response.status === 200) return body;
        // The error page's HTML is all styling; its JSON has the message and the stack.
        const error = await read('application/json').then((answer) => answer.text());
        last = `${response.status}\n${error.slice(0, 2_000)}`;
        if (response.status !== 503) break;
      } catch (error) {
        last = String(error);
      }
      await new Promise((done) => setTimeout(done, 1_000));
    }
    throw new Error(`nuxi dev did not answer 200: ${last}\n--- nuxi dev\n${output.slice(-6_000)}`);
  } finally {
    try {
      process.kill(-dev.pid, 'SIGKILL');
    } catch {
      // Already gone.
    }
  }
}

const work = realpathSync(mkdtempSync(join(tmpdir(), 'headless-kit-scaffold-')));
try {
  const packed = packAll(work);

  const tool = join(work, 'tool');
  mkdirSync(tool);
  writeFileSync(join(tool, 'package.json'), JSON.stringify({ name: 'tool', private: true }));
  const cliPackages = ['theme-cli', 'theme-core', 'vite-plugin-theme', 'sdk', 'rich-text'];
  run(
    'npm',
    [
      'install',
      '--no-audit',
      '--no-fund',
      '--silent',
      ...cliPackages.map((name) => packed.get(`@eldrajs/${name}`).tarball),
    ],
    tool
  );
  const themeDir = join(work, 'my-shop');
  process.stdout.write(
    run('node', [join(tool, 'node_modules/@eldrajs/theme-cli/dist/cli.js'), 'init', themeDir], work)
  );

  const pkg = JSON.parse(readFileSync(join(themeDir, 'package.json'), 'utf8'));
  for (const [name, range] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
    if (name.startsWith('@eldrajs/')) assert.equal(range, `^${packed.get(name).version}`, name);
  }
  assert.equal(pkg.eldra.themeId, 'my-shop');
  assert(existsSync(join(themeDir, '.gitignore')), '.gitignore');
  console.log('init: ok');

  // The versions are this commit's, which npm either lacks or has with other contents.
  const workspacePath = join(themeDir, 'pnpm-workspace.yaml');
  const overrides = [...packed].map(([name, { tarball }]) => `  '${name}': 'file:${tarball}'`);
  writeFileSync(
    workspacePath,
    readFileSync(workspacePath, 'utf8').replace(
      /^overrides:$/m,
      `overrides:\n${overrides.join('\n')}`
    )
  );
  run('pnpm', ['install', '--no-frozen-lockfile'], themeDir);
  const lockfile = readFileSync(join(themeDir, 'pnpm-lock.yaml'), 'utf8');
  assert.doesNotMatch(lockfile, /^ {2}(tar@7|minimatch@10|glob@13)\./m, 'overridden versions');
  console.log('install: ok');

  process.stdout.write(run('pnpm', ['validate'], themeDir));
  assert.match(await devAnswers(themeDir), /<main id="main"/, 'the page nuxi dev answers');
  console.log('nuxi dev: ok');
} catch (error) {
  console.error(error.stdout ?? '', error.stderr ?? '', error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
