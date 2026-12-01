// Checks docs/ the way the developer docs site (eldra-is/eldra-docs) will build it, so a broken
// page fails this repository's pull request rather than the site's next deploy:
// - every relative link in a page points at a file that exists, and a `#section` at a heading
//   in it (GitHub's anchor rule, which the site uses too);
// - every link in docs/sidebar.json is a page, and every page is in the sidebar.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const docs = join(root, 'docs');
const problems = [];

function pages(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : pages(path);
    return entry.name.endsWith('.md') ? [path] : [];
  });
}

const all = pages(docs);

/** GitHub's heading anchor: lowercase, punctuation dropped, accents kept, spaces as hyphens. */
function githubSlug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

const anchorCache = new Map();
/** The anchors a Markdown file's headings get, a repeated one numbered as GitHub numbers it. */
function anchorsOf(file) {
  if (anchorCache.has(file)) return anchorCache.get(file);
  const seen = new Map();
  const anchors = new Set();
  let fenced = false;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const heading = !fenced && /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    const text = heading[1]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[`*]/g, '')
      // Inline HTML in a heading gets no anchor text; a stray `<` or `>` left over is dropped
      // too (the slug keeps no punctuation, and nothing here is ever rendered).
      .replace(/<[^>]+>/g, '')
      .replace(/[<>]/g, '');
    const base = githubSlug(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  anchorCache.set(file, anchors);
  return anchors;
}

/** A site path's page under docs/: `/` and `/components/` are folders' `index.md`. */
function sitePage(link) {
  const path = link.replace(/^\//, '');
  return path === '' || path.endsWith('/') ? `${path}index.md` : `${path}.md`;
}

for (const file of all) {
  let fenced = false;
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      if (fenced) return;
      const prose = line.replace(/`[^`]*`/g, '');
      for (const [, target] of prose.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
        const [rawPath, anchor] = target.split('#');
        const path = decodeURIComponent(rawPath);
        const resolved =
          path === ''
            ? file
            : path.startsWith('/')
              ? join(docs, sitePage(path))
              : resolve(dirname(file), path);
        if (!existsSync(resolved)) {
          problems.push(`${relative(root, file)}:${index + 1}: no such file: ${target}`);
        } else if (
          anchor &&
          resolved.endsWith('.md') &&
          !anchorsOf(resolved).has(decodeURIComponent(anchor))
        ) {
          problems.push(
            `${relative(root, file)}:${index + 1}: no heading for #${anchor} in ${relative(root, resolved)}`
          );
        }
      }
    });
}

const sidebar = JSON.parse(readFileSync(join(docs, 'sidebar.json'), 'utf8'));
const linked = new Set();
(function walk(items) {
  for (const item of items) {
    if (item.link) {
      const page = sitePage(item.link);
      linked.add(page);
      if (!existsSync(join(docs, page))) {
        problems.push(
          `docs/sidebar.json: "${item.text}" links to ${item.link}, which is not a page`
        );
      }
    }
    if (item.items) walk(item.items);
  }
})(sidebar);

for (const file of all) {
  const page = relative(docs, file);
  if (page !== 'README.md' && !linked.has(page)) {
    problems.push(
      `docs/${page}: not in docs/sidebar.json, so the docs site has no way to reach it`
    );
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`docs: ${all.length} pages, links and sidebar ok`);
