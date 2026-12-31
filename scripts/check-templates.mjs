#!/usr/bin/env node
// Holds every site template under `templates/` to the form Core reads, and the index to listing them.
import { join } from 'node:path';
import { readJson } from './lib/localPackages.mjs';
import { indexErrors } from './lib/templateFormat.mjs';
import { INDEX, readTemplate, templateIds, TEMPLATES_DIR } from './lib/templates.mjs';

const templates = templateIds().map((id) => ({ id, ...readTemplate(id) }));
const problems = templates.flatMap(({ id, errors }) =>
  errors.map((error) => `templates/${id}: ${error}`)
);
problems.push(
  ...indexErrors(
    readJson(join(TEMPLATES_DIR, INDEX, 'package.json')),
    templates.map(({ pkg }) => pkg.name)
  ).map((error) => `templates/${INDEX}: ${error}`)
);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`templates: ${templates.length} ok`);
