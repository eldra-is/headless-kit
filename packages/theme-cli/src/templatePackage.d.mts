export interface TemplateRelease {
  version: string;
  /** npm's sha512 of the package file, `''` when it gives none. */
  integrity: string;
  deprecated: boolean;
}
export interface ArchiveFile {
  content: Buffer;
  executable: boolean;
}
export interface OpenedTemplate {
  template: Record<string, unknown> & { themeId: string };
  manifest: Record<string, unknown>;
  /** The theme's project, by path. */
  theme: Map<string, ArchiveFile>;
}
export declare function compareVersions(a: string, b: string): number;
export declare function templateReleases(
  name: string,
  request?: typeof fetch
): Promise<TemplateRelease[] | null>;
export declare function downloadTemplate(
  name: string,
  release: Pick<TemplateRelease, 'version' | 'integrity'>,
  request?: typeof fetch
): Promise<Buffer>;
export declare function readArchive(
  raw: Buffer,
  limits: { files: number; bytes: number }
): Map<string, ArchiveFile>;
export declare function openTemplate(raw: Buffer, name: string, version: string): OpenedTemplate;
export declare function writeFiles(files: Map<string, ArchiveFile>, dir: string): void;
