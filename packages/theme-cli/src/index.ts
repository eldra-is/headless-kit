export { deployTheme, detectCommitSha, DeployError } from './commands/deploy';
export type { DeployOptions, DeployResult, DeploySyncResult } from './commands/deploy';
export { fieldMigrationLines } from './deployReport';
export type {
  ConvertedFieldMigration,
  DroppedLinkRows,
  FieldMigrationReport,
  RetiredFieldMigration,
} from './deployReport';
export { initTheme, initThemeFromTemplate } from './commands/init';
export { ManifestError, writeThemeManifest } from './commands/manifest';
export type {
  ManifestLoadNuxt,
  ManifestNuxt,
  ManifestOptions,
  ManifestResult,
} from './commands/manifest';
export { scaffoldBlock } from './commands/scaffold';
export type { ScaffoldBlockOptions } from './commands/scaffold';
export { generateBlockTypesFile, generateTypes } from './commands/types';
export { validateTheme } from './commands/validate';
export type { ValidateOptions, ValidateResult } from './commands/validate';
export { scanTheme } from '@eldrajs/vite-plugin-theme/scan';
