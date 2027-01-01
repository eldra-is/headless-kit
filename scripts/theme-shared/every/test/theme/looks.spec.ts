import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { themeLooks } from '../support/looks';

/**
 * A look is one stylesheet, `app/assets/looks/<id>.css`, whose every rule is under
 * `html[data-eldra-look='<id>']`, so it reaches no other look and wins over `:root` in `main.css`. Its
 * colours and container widths are in `looks.json`, where the merchant's own still win. The markup is
 * the same in every look.
 */
const root = fileURLToPath(new URL('../..', import.meta.url));
const looksDir = join(root, 'app', 'assets', 'looks');
const ids = themeLooks.filter((look) => look !== null);
const files = existsSync(looksDir) ? readdirSync(looksDir) : [];

/** The selectors and at-rules at the top of a stylesheet, those inside `@media` and the like too. */
function rules(css: string): string[] {
  const found: string[] = [];
  let depth = 0;
  let start = 0;
  const opened: number[] = [];
  for (let at = 0; at < css.length; at += 1) {
    if (css[at] === '{') {
      if (depth === opened.length) {
        const prelude = css.slice(start, at).trim();
        if (/^@(media|supports|container|layer)\b/.test(prelude)) opened.push(depth);
        else found.push(prelude);
      }
      depth += 1;
      start = at + 1;
    } else if (css[at] === '}') {
      depth -= 1;
      if (opened.at(-1) === depth) opened.pop();
      start = at + 1;
    } else if (css[at] === ';' && depth === opened.length) start = at + 1;
  }
  return found;
}

/** The selectors of a list, commas inside brackets left alone. */
const selectors = (list: string): string[] => list.split(/,(?![^(]*\))/).map((one) => one.trim());

describe.skipIf(ids.length === 0)('the looks', () => {
  it('have a stylesheet each and no other, the default one only if it needs it', () => {
    expect(
      files.map((file) => file.replace(/\.css$/, '')).filter((id) => !ids.includes(id))
    ).toEqual([]);
    const main = readFileSync(join(root, 'app', 'assets', 'main.css'), 'utf8');
    for (const file of files) expect(main).toContain(`looks/${file}`);
  });

  it.each(files)('%s reaches its own look only', (file) => {
    const css = readFileSync(join(looksDir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const own = new RegExp(`^html\\[data-eldra-look=(['"]?)${file.replace(/\.css$/, '')}\\1\\]`);
    const loose = rules(css)
      .filter((prelude) => !/^@(font-face|keyframes)\b/.test(prelude))
      .filter((prelude) => !selectors(prelude).every((selector) => own.test(selector)));
    expect(loose).toEqual([]);
    // A literal here would win over the merchant's own; another token's value does not.
    const literal = [...css.matchAll(/(--eldra-(?:color|container)-[a-z0-9-]+)\s*:([^;}]+)/g)]
      .filter(([, , value]) => !/var\(|inherit/.test(value!))
      .map(([, name]) => name);
    expect(literal).toEqual([]);
  });

  it('change no block by reading the document', () => {
    const reads = readdirSync(join(root, 'blocks'), { recursive: true })
      .map(String)
      .filter((path) => /\.(vue|ts)$/.test(path) && !path.includes('__tests__'))
      .filter((path) =>
        /data-eldra-look|dataset\.eldraLook/.test(readFileSync(join(root, 'blocks', path), 'utf8'))
      );
    expect(reads).toEqual([]);
  });
});
