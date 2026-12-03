export declare const EXCLUDE_DIR_NAMES: readonly string[];
export declare const EXCLUDE_NESTED_DIRS: readonly { parent: string; name: string }[];
export declare function shouldCopyTemplatePath(path: string): boolean;
export declare function templateFilter(source: string): (path: string) => boolean;
