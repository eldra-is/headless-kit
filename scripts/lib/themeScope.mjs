/** What a theme is built from besides its own folder: a change here can break any of them. */
const SHARED = [
  /^packages\/(theme-core|theme-nuxt|theme-vue|vite-plugin-theme|theme-cli|ui|vue|rich-text|sdk)\//,
  /^examples\/starter-nuxt\//,
  /^scripts\//,
  /^(pnpm-lock|pnpm-workspace)\.yaml$/,
  /^(package\.json|vitest\.config\.ts|oxlint\.config\.ts|oxfmt\.config\.ts)$/,
  /^\.github\/workflows\/ci\.yml$/,
];

/**
 * Which themes a change reaches, by the paths it touches: one of its own folders reaches one theme, and
 * what they share reaches all of them and the theme `new-theme` makes.
 */
export function reachedThemes(ids, changed) {
  const shared = changed.some((path) => SHARED.some((pattern) => pattern.test(path)));
  return {
    ids: shared
      ? ids
      : ids.filter((id) =>
          changed.some(
            (path) =>
              path.startsWith(`examples/theme-${id}/`) || path.startsWith(`templates/${id}/`)
          )
        ),
    fresh: shared,
  };
}
