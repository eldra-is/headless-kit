/**
 * Whether a platform at `contractVersion` (the web contract the site was built against) has what
 * `major.minor` added, so that an older one is not asked for it. An unknown version has nothing new.
 */
export function platformHas(
  contractVersion: string | null | undefined,
  major: number,
  minor: number
): boolean {
  const match = /^(\d+)\.(\d+)\.\d+/.exec(contractVersion ?? '');
  if (match === null) return false;
  const has = Number(match[1]);
  return has > major || (has === major && Number(match[2]) >= minor);
}
