import type {
  OpenedTemplate,
  PublishedVersion,
  TemplateFile,
  TemplateList,
} from './siteTemplates.mjs';

export declare function fetchList(request?: typeof fetch): Promise<TemplateList | null>;
export declare function fetchTemplate(
  id: string,
  published: Pick<PublishedVersion, 'version' | 'commit'>,
  request?: typeof fetch
): Promise<OpenedTemplate>;
export declare function readArchive(
  raw: Buffer,
  limits: { files: number; bytes: number }
): Map<string, TemplateFile>;
export declare function writeFiles(files: Map<string, TemplateFile>, dir: string): void;
