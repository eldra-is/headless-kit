#!/usr/bin/env node
// Holds every site template under `templates/` to the form Core reads.
import { readTemplates } from './lib/templates.mjs';

const { templates, errors } = readTemplates();
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`templates: ${templates.length} ok`);
