import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { themeWorkspaceYaml } from '../templateSetup.mjs';

describe('themeWorkspaceYaml', () => {
  it("takes the kit's build approvals and overrides, without comments or its other keys", () => {
    const yaml = themeWorkspaceYaml(
      [
        'packages:',
        '  - packages/*',
        '',
        'allowBuilds:',
        '  esbuild: true',
        '',
        'minimumReleaseAge: 1440',
        'overrides:',
        '  # why',
        '  tar@7: ^8.0.2',
        "  'a@1>b': ^4.1.0 # CVE-1",
        '',
      ].join('\n')
    );
    const lines = yaml.split('\n').filter((line) => line !== '' && !line.startsWith('#'));
    expect(lines).toEqual([
      'allowBuilds:',
      '  esbuild: true',
      'minimumReleaseAgeExclude:',
      "  - '@eldrajs/*'",
      'overrides:',
      '  tar@7: ^8.0.2',
      "  'a@1>b': ^4.1.0",
    ]);
  });

  it("finds both blocks in the kit's own file", () => {
    const kit = readFileSync(
      fileURLToPath(new URL('../../../../pnpm-workspace.yaml', import.meta.url)),
      'utf8'
    );
    expect(themeWorkspaceYaml(kit)).toMatch(
      /allowBuilds:\n {2}esbuild: true[\s\S]*overrides:\n {2}\S/
    );
  });
});
