import { imageSrcset } from '@eldrajs/sdk';

/**
 * The `srcset` for an `<img>`: the caller's own when it gave one, otherwise one over the sizes the
 * Eldra media host makes, when `src` is an Eldra media asset. `width` is the original's real width
 * in pixels, when known; no candidate wider than it is listed. Anything else gets no `srcset`.
 */
export function mediaSrcset(
  src: string | null | undefined,
  srcset?: string | null,
  width?: number | null
): string | undefined {
  if (srcset) return srcset;
  if (!src) return undefined;
  return imageSrcset(src, { originalWidth: width ?? undefined });
}

/**
 * The `sizes` for an `<img>`: the caller's own when given; when the kit built the `srcset`,
 * `auto, 100vw` for a lazy image (the browser measures the box it is drawn in; one that cannot
 * falls back to the viewport width) and `100vw` for an eager one, where `auto` is not allowed.
 */
export function mediaSizes(
  sizes: string | null | undefined,
  builtSrcset: boolean,
  lazy: boolean
): string | undefined {
  if (sizes) return sizes;
  if (!builtSrcset) return undefined;
  return lazy ? 'auto, 100vw' : '100vw';
}
