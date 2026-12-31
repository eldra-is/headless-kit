export interface PublishedVersion {
  version: string;
  /** The commit that holds this version and nothing else. */
  commit: string;
  releasedAt: string;
  withdrawn?: true;
}
export interface TemplateList {
  formatVersion: 1;
  templates: Array<{ id: string; versions: PublishedVersion[] }>;
}
export interface TemplateFile {
  content: Buffer;
  executable: boolean;
}
export interface OpenedTemplate {
  template: Record<string, unknown> & { themeId: string };
  manifest: Record<string, unknown>;
  /** The theme's project, by path. */
  theme: Map<string, TemplateFile>;
  files: Map<string, TemplateFile>;
}
export declare const REPOSITORY_URL: string;
export declare const LIST_BRANCH: string;
export declare const LIST_FILE: string;
export declare const LIST_URL: string;
export declare const FORMAT_VERSION: 1;
export declare const LIMITS: {
  listBytes: number;
  templates: number;
  versions: number;
  archiveBytes: number;
  unpacked: { files: number; bytes: number };
  templateBytes: number;
  manifestBytes: number;
};
export declare function isTemplateId(value: unknown): value is string;
export declare function isVersion(value: unknown): value is string;
export declare function isCommit(value: unknown): value is string;
export declare function tagOf(id: string, version: string): string;
export declare function archiveUrl(commit: string): string;
export declare function archiveFolder(commit: string): string;
export declare function compareVersions(a: string, b: string): number;
export declare function newestFirst(a: { version: string }, b: { version: string }): number;
export declare function parseList(raw: Buffer): TemplateList;
export declare function versionsOf(list: TemplateList | null, id: string): PublishedVersion[];
export declare function openTemplate(
  files: Map<string, TemplateFile>,
  id: string,
  version: string
): OpenedTemplate;
