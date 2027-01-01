// Ambient shapes for the `virtual:eldra/*` modules `@eldrajs/vite-plugin-theme` emits.
// Neither `@eldrajs/theme-vue` nor `@eldrajs/vite-plugin-theme` ships these
// declarations to consumers (they are source-only, used to type-check each
// package's own source), so Storybook config/stories — the first place in
// this app that imports a `virtual:eldra/*` id directly — declares the slice
// it actually uses here. Kept minimal and in sync with
// `@eldrajs/vite-plugin-theme`'s own equivalent internal declaration.
declare module 'virtual:eldra/block-fields' {
  const blockFields: Record<
    string,
    Array<{
      fieldId: string;
      type: string;
      localized?: boolean;
      metadata?: Record<string, unknown>;
    }>
  >;
  export default blockFields;
}

declare module 'virtual:eldra/manifest' {
  import type { ManifestLooks, ThemeManifest } from '@eldrajs/vite-plugin-theme';
  const manifest: {
    theme: { id: string };
    tokens: ThemeManifest['tokens'];
    looks?: ManifestLooks;
  };
  export default manifest;
}

declare module 'virtual:eldra/tokens.css' {}

// Plain `tsc` (see shims-vue.d.ts) has no `vite/client` ambient CSS-import
// shim either, and pulling in `vite/client` here would require `vite` to be
// a direct devDependency just for its types. `preview.ts`'s side-effect
// `import '../app/assets/main.css'` only needs the module to exist.
declare module '*.css';
