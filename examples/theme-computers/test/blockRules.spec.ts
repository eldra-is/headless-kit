import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { scanTheme } from '@eldrajs/vite-plugin-theme/scan';

/** What holds for the source of every block of every theme (`docs/starter-kit.md`). */
const templateDir = fileURLToPath(new URL('..', import.meta.url));
const blocksDir = join(templateDir, 'blocks');
const blocks = readdirSync(blocksDir).filter((name) =>
  existsSync(join(blocksDir, name, 'block.json'))
);

describe('every block', () => {
  /**
   * The name→icon-component adapter lives in exactly one place
   * (`app/composables/iconComponent.ts`). It used to be copy-pasted into eight blocks — nine copies
   * of one fragile regex over Tabler's markup, in a codebase the customer is expected to edit — and
   * the copies also dropped what routing through `@eldrajs/ui`'s `Icon` adds: the spec's stroke
   * width, the four sizes and the decorative/labelled ARIA state. This keeps it at one.
   */
  it('no block re-implements the Tabler markup transform or hand-rolls an icon <svg>', () => {
    const reimplemented: string[] = [];
    const handRolled: string[] = [];

    for (const apiId of blocks) {
      for (const file of blockSourceFiles(join(blocksDir, apiId))) {
        const source = readFileSync(file, 'utf8');
        const where = file.slice(blocksDir.length + 1);
        // The transform: the `<svg …>` head strip that `tablerSvgBody` owns.
        if (source.includes('<svg\\b[^>]*>')) reimplemented.push(where);
        // A hand-written icon element in a template: an `<svg` with a `viewBox`, which is what a
        // copied Tabler path looks like. `EldraIcon`/`iconComponent` is the only way icons render.
        if (/<svg[\s\n][^>]*viewBox/.test(source)) handRolled.push(where);
      }
    }

    expect(
      reimplemented,
      'use `tablerSvgBody`/`renderTablerSvg` from `app/composables/iconComponent.ts` instead of ' +
        "re-implementing Tabler's markup transform"
    ).toEqual([]);
    expect(
      handRolled,
      'render icons through `EldraIcon` (a template) or `iconComponent()` (a package prop that ' +
        'takes a component) — never a hand-written `<svg>` with a copied path'
    ).toEqual([]);
  });

  /**
   * The constraint every customer block is judged by — "no Nuxt globals, no `@eldrajs/sdk`, no
   * auto-imports in `blocks/**`" (`docs/starter-kit.md`) — had nothing guarding it:
   * `test/deps.spec.ts` only checks that bare specifiers resolve to this package's own
   * `package.json`, which a Nuxt auto-import never appears in at all. A block that reaches for
   * `useRoute()` still renders in the Nuxt app and only breaks in Storybook, so this is exactly the
   * kind of drift review catches late or not at all.
   */
  it('no block uses a Nuxt global, an auto-import or @eldrajs/sdk', () => {
    // `useStorefront()` is deliberately not here: it is a plain `inject()` off `STOREFRONT_KEY`
    // (`app/composables/useStorefront.ts`), imported explicitly like every other `app/**` helper.
    const FORBIDDEN = [
      'useRoute(',
      'useRouter(',
      'useHead(',
      'useSeoMeta(',
      'useFetch(',
      'useAsyncData(',
      'useState(',
      'useRuntimeConfig(',
      'useNuxtApp(',
      '$fetch(',
      '<NuxtLink',
      "from '@eldrajs/sdk'",
      "from '#imports'",
      "from '#app'",
    ];
    const offenders: string[] = [];

    for (const apiId of blocks) {
      for (const file of blockSourceFiles(join(blocksDir, apiId))) {
        const source = readFileSync(file, 'utf8');
        for (const needle of FORBIDDEN) {
          // Only real code, never prose: every one of these blocks documents the rule in its own
          // comments, so a bare substring scan would flag the documentation.
          const inCode = source
            .split('\n')
            .filter((line) => !/^\s*(\*|\/\/|<!--)/.test(line))
            .join('\n');
          if (inCode.includes(needle)) {
            offenders.push(`${file.slice(blocksDir.length + 1)} uses ${needle}`);
          }
        }
      }
    }

    expect(
      offenders,
      'blocks/** may not use a Nuxt global, a Nuxt auto-import or `@eldrajs/sdk` — every `vue`/' +
        '`@eldrajs/*` import is explicit, which is what lets a block render in Storybook with no ' +
        'Nuxt build step. Route a same-site link through `app/components/EldraRouterLink.vue`, and ' +
        'commerce data through `useStorefront()`.'
    ).toEqual([]);
  });

  /**
   * `metadata.framing` is a promise to the editor: Studio shows framing controls for that field, and
   * the render honours them only if it goes through this theme's `UiImage`, which is what emits the
   * `data-eldra-framing*` markers and applies the focal point/zoom. `article-list` declared framing
   * on `items[].image` and then mapped the media into `ContentCard`'s `image` *prop* — a component
   * that exposes no media slot, so the theme can never render that image itself — leaving an editor
   * with controls the page ignored. The metadata is gone from that field now (see
   * `blocks/article-list/Block.vue`'s "Three documented package limits"), and this keeps the
   * promise honest for every block: declare framing only where `UiImage` does the rendering.
   */
  it('every block declaring metadata.framing renders through UiImage', () => {
    const offenders: string[] = [];

    for (const apiId of blocks) {
      const manifest = JSON.parse(
        readFileSync(join(blocksDir, apiId, 'block.json'), 'utf8')
      ) as ThemeBlockManifest;
      const declared = framingFieldIds(manifest.fields ?? []);
      if (declared.length === 0) continue;
      const source = blockSourceFiles(join(blocksDir, apiId))
        .map((file) => readFileSync(file, 'utf8'))
        .join('\n');
      if (!source.includes('UiImage')) {
        offenders.push(`${apiId} (${declared.join(', ')})`);
      }
    }

    expect(
      offenders,
      'a field with `metadata.framing` must be rendered through `app/components/ui/UiImage.vue` — ' +
        'it is what emits the `data-eldra-framing*` markers Studio keys off; otherwise drop the ' +
        'metadata rather than offering a control the render ignores'
    ).toEqual([]);
  });

  /**
   * A rich-text field cannot declare its own heading outline: `metadata.toolbar`'s `heading` control
   * is one level-agnostic id, so an editor can insert any level anywhere. The page owns the outline,
   * so each block passes `EldraRichText`'s `minHeadingLevel` floor for the place its own document
   * sits in (the clamping itself lives in `@eldrajs/theme-core`'s `clampHeadingLevel`). That prop
   * landed with exactly one of the nine call sites using it, which left an `h1` typed into an
   * article body producing a second `<h1>` on the article page — the very invariant
   * `test/pages/article.spec.ts` asserts, passing only because the fixture happens to use levels
   * 2/2/2/3. The floor is a per-call-site decision, so it cannot be enforced inside the component;
   * this scans the source instead, the same shape as `packages/ui`'s own hygiene spec. Each floor's
   * *value* is argued in a comment next to the call site it belongs to, and
   * `test/richText.spec.ts` asserts the behaviour for `article`.
   */
  it('every EldraRichText call site in blocks/** passes a min-heading-level', () => {
    const offenders: string[] = [];

    for (const apiId of blocks) {
      for (const file of blockSourceFiles(join(blocksDir, apiId))) {
        const source = readFileSync(file, 'utf8');
        // Each `<EldraRichText …>` element up to its closing `/>` — the theme never writes it with
        // a separate closing tag.
        for (const match of source.matchAll(/<EldraRichText\b[\s\S]*?\/>/g)) {
          if (!match[0].includes('min-heading-level')) {
            offenders.push(file.slice(blocksDir.length + 1));
          }
        }
      }
    }

    expect(
      offenders,
      'a rich-text document has no heading outline of its own — pass `:min-heading-level` for the ' +
        'level the document sits under in this block, and say why in a comment next to it'
    ).toEqual([]);
  });
  it('declares no validators on any list field, at any depth — Core rejects every one of them at deploy', () => {
    const result = scanTheme({ themeDir: templateDir, framework: 'nuxt' });
    const offenders: string[] = [];
    const walk = (fields: ThemeBlockManifestField[], path: string) => {
      for (const field of fields) {
        const at = `${path}${field.fieldId}`;
        if (field.type === 'list' && field.validators !== undefined) offenders.push(at);
        const item = field.metadata?.item as ThemeBlockManifestField | undefined;
        const nested = (field.metadata?.fields ?? item?.metadata?.fields) as
          | ThemeBlockManifestField[]
          | undefined;
        if (nested !== undefined) walk(nested, `${at}.`);
      }
    };
    for (const block of result.manifest!.blocks) walk(block.fields, `${block.apiId}.`);
    expect(offenders).toEqual([]);
  });
});

/** Every shipped `.vue` and `.ts` module under one block directory (never its `__tests__/`). */
function blockSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...blockSourceFiles(full));
    else if (entry.name.endsWith('.vue') || entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

interface ThemeBlockManifestField {
  fieldId: string;
  type: string;
  validators?: { required?: boolean };
  metadata?: {
    framing?: boolean;
    item?: ThemeBlockManifestField;
    fields?: ThemeBlockManifestField[];
  };
}
interface ThemeBlockManifest {
  fields?: ThemeBlockManifestField[];
}

/** Every `media` field id under one block that opts into framing, nested fields included. */
function framingFieldIds(fields: ThemeBlockManifestField[], prefix = ''): string[] {
  const out: string[] = [];
  for (const field of fields) {
    const path = prefix === '' ? field.fieldId : `${prefix}.${field.fieldId}`;
    if (field.type === 'media' && field.metadata?.framing === true) out.push(path);
    const item = field.metadata?.item;
    if (item !== undefined) out.push(...framingFieldIds([item], path));
    const nested = field.metadata?.fields;
    if (nested !== undefined) out.push(...framingFieldIds(nested, path));
  }
  return out;
}
