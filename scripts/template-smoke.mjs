#!/usr/bin/env node
// Packs every site template from this commit's packages and builds what was packed
// (`pack-template.mjs --local`), so a change to the starter or a package that breaks a template is
// seen on its pull request, not when the template is released. Build first; needs the npm registry.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { templateIds } from './lib/templates.mjs';

const out = mkdtempSync(join(tmpdir(), 'headless-kit-templates-'));
try {
  for (const id of templateIds()) {
    const script = join(import.meta.dirname, 'pack-template.mjs');
    const { status } = spawnSync(process.execPath, [script, id, '--local', '--out', out], {
      stdio: 'inherit',
    });
    if (status !== 0) process.exitCode = 1;
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
