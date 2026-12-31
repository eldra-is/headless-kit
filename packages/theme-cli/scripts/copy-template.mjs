import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { templateFilter } from '../src/templateExclude.mjs';
import { prepareTemplate } from '../src/templateSetup.mjs';

const kit = fileURLToPath(new URL('../../..', import.meta.url));
const source = fileURLToPath(new URL('../../../examples/starter-nuxt', import.meta.url));
const target = fileURLToPath(new URL('../template', import.meta.url));

rmSync(target, { recursive: true, force: true });
cpSync(source, target, {
  recursive: true,
  filter: templateFilter(source),
});
prepareTemplate(target, kit);
