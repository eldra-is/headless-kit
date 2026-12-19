import { describe, expect, it } from 'vitest';
import { mediaSizes, mediaSrcset } from '../eldraMedia';

const ASSET =
  'https://media.eldra.app/public/0b6f3f9c-1d2e-4c3b-9a8f-2e1d0c9b8a7f/assets/5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';

describe('mediaSrcset', () => {
  it('lists the media host sizes for an Eldra asset, whatever size the URL names', () => {
    expect(mediaSrcset(`${ASSET}/full`)).toBe(
      `${ASSET}/sm 400w, ${ASSET}/md 800w, ${ASSET}/lg 1200w, ${ASSET}/xl 1920w, ` +
        `${ASSET}/full 2560w, ${ASSET}/uhd 3840w`
    );
  });

  it('stops at the original width', () => {
    expect(mediaSrcset(ASSET, undefined, 1000)).toBe(
      `${ASSET}/sm 400w, ${ASSET}/md 800w, ${ASSET}/lg 1000w`
    );
  });

  it("keeps the caller's own srcset", () => {
    expect(mediaSrcset(ASSET, 'a.jpg 1x')).toBe('a.jpg 1x');
  });

  it('gives nothing for an image hosted anywhere else', () => {
    expect(mediaSrcset('https://example.com/a.jpg')).toBeUndefined();
    expect(mediaSrcset(undefined)).toBeUndefined();
  });
});

describe('mediaSizes', () => {
  it("keeps the caller's own sizes", () => {
    expect(mediaSizes('50vw', true, true)).toBe('50vw');
  });

  it('lets a lazy image measure its own box, and an eager one take the viewport', () => {
    expect(mediaSizes(undefined, true, true)).toBe('auto, 100vw');
    expect(mediaSizes(undefined, true, false)).toBe('100vw');
  });

  it('adds nothing to a srcset the caller wrote', () => {
    expect(mediaSizes(undefined, false, true)).toBeUndefined();
  });
});
