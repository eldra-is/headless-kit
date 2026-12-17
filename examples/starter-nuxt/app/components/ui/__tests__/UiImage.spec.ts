// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { axe } from '../../../../test/support/axe';
import { describe, expect, it } from 'vitest';
import UiImage from '../UiImage.vue';

describe('UiImage', () => {
  it('renders the src, alt, and default sizes/loading on the media element', () => {
    const wrapper = mount(UiImage, { props: { src: '/demo/hero.svg', alt: 'A cozy living room' } });
    const img = wrapper.find('[data-part="media"]');
    expect(img.attributes('src')).toBe('/demo/hero.svg');
    expect(img.attributes('alt')).toBe('A cozy living room');
    expect(img.attributes('sizes')).toBe('100vw');
    expect(img.attributes('loading')).toBe('lazy');
    expect(img.attributes('fetchpriority')).toBeUndefined();
  });

  it('renders alt="" for an explicitly empty alt (the decorative case)', () => {
    const wrapper = mount(UiImage, { props: { src: '/demo/hero.svg', alt: '' } });
    expect(wrapper.get('[data-part="media"]').attributes('alt')).toBe('');
  });

  it('does not mark a non-empty alt as decorative', () => {
    const wrapper = mount(UiImage, { props: { src: '/demo/hero.svg', alt: 'Alt text' } });
    expect(wrapper.find('[data-part="placeholder"]').exists()).toBe(false);
    expect(wrapper.get('[data-part="media"]').attributes('alt')).toBe('Alt text');
  });

  it('renders the placeholder, never an empty <img>, when there is no src', async () => {
    const wrapper = mount(UiImage, { props: { src: '', alt: '' } });
    expect(wrapper.find('[data-part="media"]').exists()).toBe(false);
    expect(wrapper.findAll('img')).toEqual([]);
    const placeholder = wrapper.get('[data-part="placeholder"]');
    // An empty alt is the decorative case: hidden rather than announced as "No image available".
    expect(placeholder.attributes('aria-hidden')).toBe('true');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('names the placeholder when the missing image was not decorative', () => {
    const wrapper = mount(UiImage, { props: { src: '', alt: 'A cozy living room' } });
    const placeholder = wrapper.get('[data-part="placeholder"]');
    expect(placeholder.attributes('role')).toBe('img');
    expect(placeholder.attributes('aria-label')).toBeTruthy();
  });

  it('renders eager loading and fetchpriority="high" when priority is set', () => {
    const wrapper = mount(UiImage, {
      props: { src: '/demo/hero.svg', alt: 'Hero', priority: true },
    });
    const img = wrapper.get('[data-part="media"]');
    expect(img.attributes('loading')).toBe('eager');
    expect(img.attributes('fetchpriority')).toBe('high');
  });

  it('gives an Eldra media URL a srcset over the resized variants, and nothing else one', () => {
    const asset =
      'https://media.eldra.app/public/c9b33818-171d-4a1b-9f8b-59766221ef6d/assets/1db37eb4-126a-4e23-8771-c3e93f35e64b';
    const media = mount(UiImage, { props: { src: asset, alt: 'Hero' } }).get('[data-part="media"]');
    expect(media.attributes('src')).toBe(asset);
    expect(media.attributes('srcset')).toBe(
      `${asset}/sm 400w, ${asset}/md 800w, ${asset}/lg 1200w, ${asset}/xl 1920w, ${asset}/full 2560w, ${asset}/uhd 3840w`
    );
    const other = mount(UiImage, { props: { src: '/demo/hero.svg', alt: 'Hero' } });
    expect(other.get('[data-part="media"]').attributes('srcset')).toBeUndefined();
  });

  it('maps a known aspect string to a fixed ratio preset on the frame', () => {
    const wrapper = mount(UiImage, {
      props: { src: '/demo/hero.svg', alt: 'Hero', aspect: '16/9' },
    });
    expect(wrapper.get('[data-part="frame"]').attributes('style')).toContain(
      'aspect-ratio: 16 / 9'
    );
  });

  it('falls back to an inline aspect-ratio style on the root for an unknown aspect string', () => {
    const wrapper = mount(UiImage, {
      props: { src: '/demo/hero.svg', alt: 'Hero', aspect: '5/2' },
    });
    expect(wrapper.get('[data-part="root"]').attributes('style')).toContain('aspect-ratio: 5/2');
  });

  it('applies object-position from framing when given without entry context', () => {
    const wrapper = mount(UiImage, {
      props: {
        src: '/demo/hero.svg',
        alt: 'Hero',
        framing: { x: 0.25, y: 0.75, zoom: 1 },
      },
    });
    const img = wrapper.get('[data-part="media"]');
    expect(img.classes()).toContain('eldra:object-cover');
    expect(img.attributes('style')).toContain('object-position: 25% 75%');
    expect(img.attributes('data-eldra-framing')).toBeUndefined();
  });

  it('scales and sets a clamped transform-origin when zoom is above 1', () => {
    const wrapper = mount(UiImage, {
      props: {
        src: '/demo/hero.svg',
        alt: 'Hero',
        framing: { x: 0.2, y: 0.6, zoom: 2 },
      },
    });
    const style = wrapper.get('[data-part="media"]').attributes('style') ?? '';
    expect(style).toContain('object-position: 20% 60%');
    expect(style).toContain('transform: scale(2)');
    // zoom 2's safe band is [25, 75]; x = 20 clamps to 25, y = 60 stays.
    expect(style).toContain('transform-origin: 25% 60%');
  });

  it('applies the Studio overlay data attrs when entryId and fieldPath are given', () => {
    const wrapper = mount(UiImage, {
      props: {
        src: '/demo/hero.svg',
        alt: 'Hero',
        framing: { x: 0.5, y: 0.5, zoom: 1 },
        entryId: 'entry-1',
        fieldPath: 'image',
      },
    });
    const img = wrapper.get('[data-part="media"]');
    expect(img.attributes('data-eldra-framing')).toBe('image');
    expect(img.attributes('data-eldra-framing-entry')).toBe('entry-1');
  });

  it('forwards class and style to the root, and other attrs to the media element', () => {
    const wrapper = mount(UiImage, {
      props: { src: '/demo/hero.svg', alt: 'Hero' },
      attrs: { class: 'rounded-lg', 'data-testid': 'hero-image' },
    });
    expect(wrapper.classes()).toContain('rounded-lg');
    const img = wrapper.get('[data-part="media"]');
    expect(img.classes()).not.toContain('rounded-lg');
    expect(img.attributes('data-testid')).toBe('hero-image');
  });

  it('has no axe violations', async () => {
    const wrapper = mount(UiImage, { props: { src: '/demo/hero.svg', alt: 'A cozy living room' } });
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  // A radius belongs on the frame, which is the element that clips its content — never on the
  // media inside it, where `overflow-hidden` would have nothing to round.
  describe('rounded', () => {
    it('applies no radius class by default', () => {
      const wrapper = mount(UiImage, { props: { src: '/demo/hero.svg', alt: 'Hero' } });
      const frame = wrapper.get('[data-part="frame"]');
      expect(frame.classes()).not.toContain('eldra:rounded-lg');
      expect(frame.classes()).not.toContain('eldra:rounded-xl');
    });

    it.each(['lg', 'xl'] as const)('forwards rounded="%s" to the frame', (rounded) => {
      const wrapper = mount(UiImage, { props: { src: '/demo/hero.svg', alt: 'Hero', rounded } });
      expect(wrapper.get('[data-part="frame"]').classes()).toContain(`eldra:rounded-${rounded}`);
    });
  });

  // `fill` is for a background image: the frame's height comes from its positioned ancestor, so
  // nothing may try to derive one from media this wrapper has no intrinsic size for.
  describe('fill', () => {
    it('fills the nearest positioned ancestor: absolute inset-0 h-full w-full on root, h-full w-full on frame', () => {
      const wrapper = mount(UiImage, {
        props: { src: '/demo/hero.svg', alt: 'Hero', fill: true },
      });
      const root = wrapper.get('[data-part="root"]');
      expect(root.classes()).toEqual(
        expect.arrayContaining(['absolute', 'inset-0', 'h-full', 'w-full'])
      );
      const frame = wrapper.get('[data-part="frame"]');
      expect(frame.classes()).toEqual(expect.arrayContaining(['h-full', 'w-full']));
      const media = wrapper.get('[data-part="media"]');
      expect(media.classes()).toContain('eldra:object-cover');
    });

    it('resolves to ratio="auto" (no forced aspect-ratio) while filling', () => {
      const wrapper = mount(UiImage, {
        props: { src: '/demo/hero.svg', alt: 'Hero', fill: true, aspect: '16/9' },
      });
      // `fill` wins over `aspect` — the frame fills its ancestor, it does not reserve a box.
      expect(wrapper.get('[data-part="frame"]').attributes('style')).toContain(
        'aspect-ratio: auto'
      );
    });

    it('does not apply the inline aspect-ratio fallback style while filling', () => {
      const wrapper = mount(UiImage, {
        props: { src: '/demo/hero.svg', alt: 'Hero', fill: true, aspect: '5/2' },
      });
      expect(wrapper.get('[data-part="root"]').attributes('style')).toBeUndefined();
    });
  });

  describe('fit', () => {
    it('defaults to cover: the frame stays w-full, the media stays h-full w-full object-cover — unchanged', () => {
      const wrapper = mount(UiImage, { props: { src: '/demo/hero.svg', alt: 'Hero' } });
      const frame = wrapper.get('[data-part="frame"]');
      expect(frame.classes()).toContain('eldra:w-full');
      expect(frame.classes()).not.toContain('w-auto');
      const media = wrapper.get('[data-part="media"]');
      expect(media.classes()).toEqual(
        expect.arrayContaining(['eldra:h-full', 'eldra:w-full', 'eldra:object-cover'])
      );
      expect(media.classes()).not.toContain('eldra:object-contain');
    });

    /**
     * `contain` is not just `object-contain` on the media. `Image`'s `frame` is unconditionally
     * `w-full overflow-hidden`, so a tall (portrait) image under
     * `h-full w-full` still computes its box from the frame's full width scaled by its own
     * intrinsic ratio — if that scaled height exceeds a height cap on the frame (the lightbox's
     * `max-h-[85vh]`), the frame's `overflow-hidden` clips it instead of shrinking it, the
     * opposite of "contain". `contain` therefore also
     * shrink-wraps the frame (`w-auto max-w-full`) and gives the media both a width and a height
     * constraint together (`h-auto w-auto max-w-full max-h-[inherit]`, `max-h-[inherit]` reading
     * the frame's own `max-height` back onto the media) rather than a percentage height that
     * resolves independently of the frame's cap.
     */
    it('fit="contain" shrink-wraps the frame and gives the media both a width and a height constraint', () => {
      const wrapper = mount(UiImage, {
        props: { src: '/demo/hero.svg', alt: 'Hero', fit: 'contain' },
      });
      const frame = wrapper.get('[data-part="frame"]');
      expect(frame.classes()).toEqual(expect.arrayContaining(['w-auto', 'max-w-full']));
      const media = wrapper.get('[data-part="media"]');
      expect(media.classes()).toEqual(
        expect.arrayContaining([
          'object-contain',
          'h-auto',
          'w-auto',
          'max-w-full',
          'max-h-[inherit]',
        ])
      );
    });

    it("composes with a caller-supplied classes.frame height cap (the lightbox's max-h-[85vh])", () => {
      const wrapper = mount(UiImage, {
        props: {
          src: '/demo/hero.svg',
          alt: 'Hero',
          fit: 'contain',
          classes: { frame: 'max-h-[85vh]' },
        },
      });
      const frame = wrapper.get('[data-part="frame"]');
      expect(frame.classes()).toEqual(
        expect.arrayContaining(['w-auto', 'max-w-full', 'max-h-[85vh]'])
      );
    });
  });

  // The caller's own value for a part always wins over whatever `rounded`/`fill`/`fit` set, so a
  // radius with no preset and a frame-level size constraint both stay reachable.
  describe('classes pass-through', () => {
    it('forwards an arbitrary classes.frame to the frame, merged with rounded', () => {
      const wrapper = mount(UiImage, {
        props: {
          src: '/demo/hero.svg',
          alt: 'Hero',
          rounded: 'lg',
          classes: { frame: 'max-h-[85vh]' },
        },
      });
      const frame = wrapper.get('[data-part="frame"]');
      expect(frame.classes()).toContain('max-h-[85vh]');
      expect(frame.classes()).toContain('eldra:rounded-lg');
    });

    it("lets the caller's own classes.frame win over fill's forced h-full w-full", () => {
      const wrapper = mount(UiImage, {
        props: {
          src: '/demo/hero.svg',
          alt: 'Hero',
          fill: true,
          classes: { frame: 'h-1/2' },
        },
      });
      // tailwind-merge collapses the "h-*" group, so the caller's own value wins outright.
      expect(wrapper.get('[data-part="frame"]').classes()).toContain('h-1/2');
    });

    it("lets the caller's own classes.media win over fit's forced object-contain", () => {
      const wrapper = mount(UiImage, {
        props: {
          src: '/demo/hero.svg',
          alt: 'Hero',
          fit: 'contain',
          classes: { media: 'object-cover' },
        },
      });
      expect(wrapper.get('[data-part="media"]').classes()).toContain('object-cover');
    });

    it('passes class through to the root untouched when fill is not set', () => {
      const wrapper = mount(UiImage, {
        props: { src: '/demo/hero.svg', alt: 'Hero' },
        attrs: { class: 'custom-root' },
      });
      expect(wrapper.get('[data-part="root"]').classes()).toContain('custom-root');
    });

    it("lets the caller's own class win over fill's root classes", () => {
      const wrapper = mount(UiImage, {
        props: { src: '/demo/hero.svg', alt: 'Hero', fill: true },
        attrs: { class: 'relative' },
      });
      const classes = wrapper.get('[data-part="root"]').classes();
      expect(classes).toContain('relative');
      expect(classes).not.toContain('absolute');
    });
  });
});
